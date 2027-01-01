<?php

declare(strict_types=1);

namespace Service\Complaint;

use Database;
use DomainException;
use finfo;
use PDO;
use Service\Audit\AuditLogService;
use Service\Notification\NotificationService;
use Throwable;

class ComplaintService
{
    public const CATEGORIES = [
        'lost_parcel' => ['label' => 'Lost Parcel', 'requires_cn' => true, 'priority' => 'critical'],
        'damaged_parcel' => ['label' => 'Damaged Parcel', 'requires_cn' => true, 'priority' => 'high'],
        'pod_needed' => ['label' => 'Proof of Delivery (POD)', 'requires_cn' => true, 'priority' => 'normal'],
        'fake_delivery_attempt' => ['label' => 'Fake Delivery Attempt', 'requires_cn' => true, 'priority' => 'critical'],
        'late_delivery' => ['label' => 'Late Delivery', 'requires_cn' => true, 'priority' => 'normal'],
        'stuck_in_transit' => ['label' => 'Stuck in Transit', 'requires_cn' => true, 'priority' => 'high'],
        'wrongly_returned' => ['label' => 'Wrongly Returned', 'requires_cn' => true, 'priority' => 'high'],
        'cod_payment_issue' => ['label' => 'COD Payment Issue', 'requires_cn' => false, 'priority' => 'high'],
        'missing_payment' => ['label' => 'Missing Payment', 'requires_cn' => false, 'priority' => 'critical'],
        'wrong_charges' => ['label' => 'Wrong Courier Charges', 'requires_cn' => false, 'priority' => 'normal'],
        'other' => ['label' => 'Other', 'requires_cn' => false, 'priority' => 'normal'],
    ];

    public const STATUSES = ['new', 'in_progress', 'waiting_for_merchant', 'resolved', 'closed'];

    private const ALLOWED_MIME = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'application/pdf' => 'pdf',
    ];
    private const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

    private NotificationService $notificationService;
    private AuditLogService $auditService;

    public function __construct(private Database $db)
    {
        $this->notificationService = new NotificationService($db);
        $this->auditService = new AuditLogService($db);
    }

    public function categories(): array
    {
        $out = [];
        foreach (self::CATEGORIES as $key => $meta) {
            $out[] = [
                'key' => $key,
                'label' => $meta['label'],
                'requires_cn' => $meta['requires_cn'],
                'priority' => $meta['priority'],
            ];
        }
        return $out;
    }

    public function list(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(50, max(1, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $where = ['t.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['status']) && in_array((string) $filters['status'], self::STATUSES, true)) {
            $where[] = 't.status = :status';
            $params['status'] = (string) $filters['status'];
        }

        if (!empty($filters['category']) && array_key_exists((string) $filters['category'], self::CATEGORIES)) {
            $where[] = 't.category = :category';
            $params['category'] = (string) $filters['category'];
        }

        if (!empty($filters['search'])) {
            $s = '%' . trim((string) $filters['search']) . '%';
            $where[] = '(t.ticket_number LIKE :s_num OR t.tracking_number LIKE :s_cn OR t.subject LIKE :s_subj OR t.description LIKE :s_desc OR t.category LIKE :s_cat)';
            $params['s_num'] = $s;
            $params['s_cn'] = $s;
            $params['s_subj'] = $s;
            $params['s_desc'] = $s;
            $params['s_cat'] = $s;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM complaint_tickets t WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT t.* FROM complaint_tickets t
             WHERE {$whereSql}
             ORDER BY t.has_unread_support_reply DESC, t.updated_at DESC, t.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $tickets = array_map([$this, 'formatTicket'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        $unreadRow = $this->db->fetchOne(
            'SELECT COUNT(*) AS c FROM complaint_tickets WHERE merchant_id = ? AND has_unread_support_reply = 1',
            [$merchantId]
        );

        return [
            'tickets' => $tickets,
            'unread_count' => (int) ($unreadRow['c'] ?? 0),
            'categories' => $this->categories(),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function getDetail(int $merchantId, string $ticketRef, bool $markSupportRead = false): ?array
    {
        if (ctype_digit($ticketRef)) {
            $ticket = $this->db->fetchOne(
                'SELECT * FROM complaint_tickets WHERE id = ? AND merchant_id = ? LIMIT 1',
                [(int) $ticketRef, $merchantId]
            );
        } else {
            $ticket = $this->db->fetchOne(
                'SELECT * FROM complaint_tickets WHERE ticket_number = ? AND merchant_id = ? LIMIT 1',
                [trim($ticketRef), $merchantId]
            );
        }

        if ($ticket === null) {
            return null;
        }

        $ticketId = (int) $ticket['id'];

        if ($markSupportRead && (bool) $ticket['has_unread_support_reply']) {
            $this->db->execute(
                "UPDATE complaint_messages SET is_read = 1, read_at = NOW()
                 WHERE ticket_id = ? AND merchant_id = ? AND sender_role = 'support' AND is_read = 0",
                [$ticketId, $merchantId]
            );
            $this->db->execute(
                'UPDATE complaint_tickets SET has_unread_support_reply = 0 WHERE id = ? AND merchant_id = ?',
                [$ticketId, $merchantId]
            );
            $ticket['has_unread_support_reply'] = 0;
        }

        $messages = $this->db->fetchAll(
            'SELECT * FROM complaint_messages WHERE ticket_id = ? AND merchant_id = ? ORDER BY created_at ASC, id ASC',
            [$ticketId, $merchantId]
        );

        $attachments = $this->db->fetchAll(
            'SELECT id, ticket_id, message_id, original_name, mime_type, file_size, created_at
             FROM complaint_attachments WHERE ticket_id = ? AND merchant_id = ? ORDER BY id ASC',
            [$ticketId, $merchantId]
        );

        $events = $this->db->fetchAll(
            'SELECT * FROM complaint_events WHERE ticket_id = ? AND merchant_id = ? ORDER BY created_at ASC, id ASC',
            [$ticketId, $merchantId]
        );

        $attByMsg = [];
        foreach ($attachments as $att) {
            $key = $att['message_id'] !== null ? (int) $att['message_id'] : 0;
            $attByMsg[$key][] = [
                'id' => (int) $att['id'],
                'original_name' => (string) $att['original_name'],
                'mime_type' => (string) $att['mime_type'],
                'file_size' => (int) $att['file_size'],
                'download_url' => '/complaints/attachment?id=' . (int) $att['id'],
                'created_at' => $att['created_at'],
            ];
        }

        return [
            'ticket' => $this->formatTicket($ticket),
            'messages' => array_map(static function (array $m) use ($attByMsg): array {
                $mid = (int) $m['id'];
                return [
                    'id' => $mid,
                    'sender_role' => (string) $m['sender_role'],
                    'sender_name' => (string) $m['sender_name'],
                    'message' => (string) $m['message'],
                    'is_read' => (bool) $m['is_read'],
                    'created_at' => $m['created_at'],
                    'attachments' => $attByMsg[$mid] ?? [],
                ];
            }, $messages),
            'attachments' => $attByMsg[0] ?? [],
            'events' => array_map(static fn (array $e): array => [
                'id' => (int) $e['id'],
                'event_type' => (string) $e['event_type'],
                'description' => (string) $e['description'],
                'from_status' => $e['from_status'],
                'to_status' => $e['to_status'],
                'actor_role' => (string) $e['actor_role'],
                'actor_name' => $e['actor_name'],
                'created_at' => $e['created_at'],
            ], $events),
        ];
    }

    /**
     * @throws Throwable
     */
    public function create(
        int $merchantId,
        int $userId,
        string $userName,
        array $data,
        array $uploadedFiles = []
    ): array {
        $category = trim((string) ($data['category'] ?? ''));
        if (!array_key_exists($category, self::CATEGORIES)) {
            throw new DomainException('Please select a valid complaint category.', 422);
        }

        $meta = self::CATEGORIES[$category];
        $subject = trim((string) ($data['subject'] ?? ''));
        $description = trim((string) ($data['description'] ?? ''));
        $trackingNumber = trim((string) ($data['tracking_number'] ?? ''));

        if (mb_strlen($subject) < 3 || mb_strlen($subject) > 200) {
            throw new DomainException('Subject must be between 3 and 200 characters.', 422);
        }
        if (mb_strlen($description) < 10) {
            throw new DomainException('Please provide a detailed description (at least 10 characters).', 422);
        }

        $shipmentId = null;
        if ($meta['requires_cn'] && $trackingNumber === '') {
            throw new DomainException("Shipment CN is required for '{$meta['label']}' complaints.", 422);
        }

        if ($trackingNumber !== '') {
            $shipment = $this->db->fetchOne(
                'SELECT id, tracking_number FROM shipments WHERE tracking_number = ? AND merchant_id = ? LIMIT 1',
                [$trackingNumber, $merchantId]
            );
            if ($shipment === null) {
                throw new DomainException('Shipment CN not found for your merchant account.', 404);
            }
            $shipmentId = (int) $shipment['id'];
            $trackingNumber = (string) $shipment['tracking_number'];
        }

        $ticketNumber = 'TKT-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));

        return $this->db->transaction(function (Database $db) use (
            $merchantId, $userId, $userName, $ticketNumber, $shipmentId, $trackingNumber,
            $category, $meta, $subject, $description, $uploadedFiles
        ) {
            $ticketId = (int) $db->insert(
                'INSERT INTO complaint_tickets (
                    ticket_number, merchant_id, created_by_user_id, shipment_id, tracking_number,
                    category, priority, subject, description, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $ticketNumber,
                    $merchantId,
                    $userId,
                    $shipmentId,
                    $trackingNumber !== '' ? $trackingNumber : null,
                    $category,
                    $meta['priority'],
                    $subject,
                    $description,
                    'new',
                ]
            );

            $messageId = (int) $db->insert(
                'INSERT INTO complaint_messages (
                    ticket_id, merchant_id, sender_user_id, sender_role, sender_name, message, is_read
                ) VALUES (?, ?, ?, ?, ?, ?, 1)',
                [$ticketId, $merchantId, $userId, 'merchant', $userName, $description]
            );

            foreach ($uploadedFiles as $file) {
                $this->storeAttachment($db, $ticketId, $messageId, $merchantId, $file);
            }

            $db->insert(
                'INSERT INTO complaint_events (
                    ticket_id, merchant_id, event_type, description, from_status, to_status, actor_role, actor_name
                ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)',
                [$ticketId, $merchantId, 'ticket_created', "Complaint {$ticketNumber} submitted ({$meta['label']}).", 'new', 'merchant', $userName]
            );

            $this->auditService->log(
                action: 'complaint_created',
                module: 'complaints',
                description: "Submitted complaint {$ticketNumber} ({$meta['label']})",
                entityType: 'complaint_ticket',
                entityId: $ticketId,
                newValues: ['ticket_number' => $ticketNumber, 'category' => $category, 'priority' => $meta['priority']],
                merchantId: $merchantId,
                userId: $userId
            );

            $this->notificationService->createSafe(
                merchantId: $merchantId,
                type: 'complaint.submitted',
                title: 'Complaint Submitted',
                message: "Your complaint {$ticketNumber} ({$meta['label']}) has been received.",
                data: ['ticket_id' => $ticketId, 'ticket_number' => $ticketNumber],
                actionUrl: '/complaints/' . rawurlencode($ticketNumber),
                dedupeKey: "complaint:{$ticketId}:submitted",
                db: $db
            );

            return $this->getDetail($merchantId, (string) $ticketId);
        });
    }

    /**
     * Merchant reply. Automatically reopens a resolved ticket.
     *
     * @throws Throwable
     */
    public function replyAsMerchant(
        int $merchantId,
        int $userId,
        string $userName,
        int $ticketId,
        string $message,
        array $uploadedFiles = []
    ): array {
        $text = trim($message);
        if (mb_strlen($text) < 2) {
            throw new DomainException('Reply message cannot be empty.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $userId, $userName, $ticketId, $text, $uploadedFiles) {
            $ticket = $db->fetchOne(
                'SELECT * FROM complaint_tickets WHERE id = ? AND merchant_id = ? FOR UPDATE',
                [$ticketId, $merchantId]
            );
            if ($ticket === null) {
                throw new DomainException('Complaint ticket not found.', 404);
            }
            if ((string) $ticket['status'] === 'closed') {
                throw new DomainException('Closed tickets cannot receive replies.', 422);
            }

            $messageId = (int) $db->insert(
                'INSERT INTO complaint_messages (
                    ticket_id, merchant_id, sender_user_id, sender_role, sender_name, message, is_read
                ) VALUES (?, ?, ?, ?, ?, ?, 1)',
                [$ticketId, $merchantId, $userId, 'merchant', $userName, $text]
            );

            foreach ($uploadedFiles as $file) {
                $this->storeAttachment($db, $ticketId, $messageId, $merchantId, $file);
            }

            $currentStatus = (string) $ticket['status'];
            $reopened = ($currentStatus === 'resolved');
            $nextStatus = $reopened ? 'in_progress' : ($currentStatus === 'waiting_for_merchant' ? 'in_progress' : $currentStatus);

            if ($nextStatus !== $currentStatus) {
                $db->execute(
                    'UPDATE complaint_tickets SET status = ?, updated_at = NOW() WHERE id = ? AND merchant_id = ?',
                    [$nextStatus, $ticketId, $merchantId]
                );
                $db->insert(
                    'INSERT INTO complaint_events (
                        ticket_id, merchant_id, event_type, description, from_status, to_status, actor_role, actor_name
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [
                        $ticketId,
                        $merchantId,
                        $reopened ? 'ticket_reopened' : 'status_changed',
                        $reopened ? 'Ticket reopened by merchant reply.' : 'Status updated after merchant reply.',
                        $currentStatus,
                        $nextStatus,
                        'merchant',
                        $userName,
                    ]
                );
            } else {
                $db->execute('UPDATE complaint_tickets SET updated_at = NOW() WHERE id = ?', [$ticketId]);
            }

            $this->auditService->log(
                action: $reopened ? 'complaint_reopened' : 'complaint_replied',
                module: 'complaints',
                description: ($reopened ? 'Reopened' : 'Replied to') . " complaint {$ticket['ticket_number']}",
                entityType: 'complaint_ticket',
                entityId: $ticketId,
                merchantId: $merchantId,
                userId: $userId
            );

            if ($reopened) {
                $this->notificationService->createSafe(
                    merchantId: $merchantId,
                    type: 'complaint.reopened',
                    title: 'Complaint Reopened',
                    message: "Complaint {$ticket['ticket_number']} has been reopened following your reply.",
                    data: ['ticket_id' => $ticketId, 'ticket_number' => $ticket['ticket_number']],
                    actionUrl: '/complaints/' . rawurlencode((string) $ticket['ticket_number']),
                    db: $db
                );
            }

            return $this->getDetail($merchantId, (string) $ticketId);
        });
    }

    /**
     * TRUSTED BACKEND OPERATION — Support agent reply (NOT exposed to merchant routes).
     *
     * @throws Throwable
     */
    public function addSupportReply(int $ticketId, string $agentName, string $message, ?string $newStatus = null): array
    {
        return $this->db->transaction(function (Database $db) use ($ticketId, $agentName, $message, $newStatus) {
            $ticket = $db->fetchOne('SELECT * FROM complaint_tickets WHERE id = ? FOR UPDATE', [$ticketId]);
            if ($ticket === null) {
                throw new DomainException('Ticket not found.', 404);
            }
            $merchantId = (int) $ticket['merchant_id'];

            $db->insert(
                "INSERT INTO complaint_messages (
                    ticket_id, merchant_id, sender_user_id, sender_role, sender_name, message, is_read
                ) VALUES (?, ?, NULL, 'support', ?, ?, 0)",
                [$ticketId, $merchantId, $agentName, trim($message)]
            );

            $status = ($newStatus !== null && in_array($newStatus, self::STATUSES, true))
                ? $newStatus
                : (string) $ticket['status'];

            $db->execute(
                "UPDATE complaint_tickets
                 SET has_unread_support_reply = 1, status = ?, resolved_at = IF(? = 'resolved', NOW(), resolved_at), updated_at = NOW()
                 WHERE id = ?",
                [$status, $status, $ticketId]
            );

            $this->notificationService->createSafe(
                merchantId: $merchantId,
                type: $status === 'resolved' ? 'complaint.resolved' : 'complaint.replied',
                title: $status === 'resolved' ? 'Complaint Resolved' : 'New Support Reply',
                message: $status === 'resolved'
                    ? "Your complaint {$ticket['ticket_number']} has been resolved."
                    : "You have received a new reply on complaint {$ticket['ticket_number']}.",
                data: ['ticket_id' => $ticketId, 'ticket_number' => $ticket['ticket_number']],
                actionUrl: '/complaints/' . rawurlencode((string) $ticket['ticket_number']),
                db: $db
            );

            return $this->getDetail($merchantId, (string) $ticketId);
        });
    }

    public function getAttachmentForDownload(int $merchantId, int $attachmentId): ?array
    {
        return $this->db->fetchOne(
            'SELECT * FROM complaint_attachments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$attachmentId, $merchantId]
        );
    }

    private function storeAttachment(
        Database $db,
        int $ticketId,
        int $messageId,
        int $merchantId,
        array $file
    ): void {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            return;
        }
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > self::MAX_FILE_BYTES) {
            throw new DomainException('Attachment must be between 1 byte and 5 MB.', 422);
        }

        $tmpPath = (string) ($file['tmp_name'] ?? '');
        if ($tmpPath === '' || !is_file($tmpPath)) {
            throw new DomainException('Invalid uploaded attachment.', 422);
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $detectedMime = (string) $finfo->file($tmpPath);
        if (!array_key_exists($detectedMime, self::ALLOWED_MIME)) {
            throw new DomainException('Only JPG, PNG, and PDF attachments are allowed.', 422);
        }

        $ext = self::ALLOWED_MIME[$detectedMime];
        $storedName = sprintf('cmp_%d_%s.%s', $merchantId, bin2hex(random_bytes(16)), $ext);
        $dir = STORAGE_PATH . DIRECTORY_SEPARATOR . 'complaints';
        if (!is_dir($dir) && !mkdir($dir, 0750, true) && !is_dir($dir)) {
            throw new DomainException('Unable to create attachment storage directory.', 500);
        }

        $dest = $dir . DIRECTORY_SEPARATOR . $storedName;
        $moved = is_uploaded_file($tmpPath) ? move_uploaded_file($tmpPath, $dest) : copy($tmpPath, $dest);
        if (!$moved) {
            throw new DomainException('Failed to store attachment securely.', 500);
        }

        $db->insert(
            'INSERT INTO complaint_attachments (
                ticket_id, message_id, merchant_id, original_name, stored_name, mime_type, file_size, storage_path
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $ticketId,
                $messageId,
                $merchantId,
                mb_substr(basename((string) ($file['name'] ?? 'attachment')), 0, 255),
                $storedName,
                $detectedMime,
                $size,
                'storage/complaints/' . $storedName,
            ]
        );
    }

    private function formatTicket(array $row): array
    {
        $catKey = (string) $row['category'];
        return [
            'id' => (int) $row['id'],
            'ticket_number' => (string) $row['ticket_number'],
            'shipment_id' => $row['shipment_id'] !== null ? (int) $row['shipment_id'] : null,
            'tracking_number' => $row['tracking_number'],
            'category' => $catKey,
            'category_label' => self::CATEGORIES[$catKey]['label'] ?? $catKey,
            'priority' => (string) $row['priority'],
            'subject' => (string) $row['subject'],
            'description' => (string) $row['description'],
            'status' => (string) $row['status'],
            'has_unread_support_reply' => (bool) $row['has_unread_support_reply'],
            'resolution_note' => $row['resolution_note'],
            'resolved_at' => $row['resolved_at'],
            'closed_at' => $row['closed_at'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }
}
