<?php

declare(strict_types=1);

namespace Service\Notification;

use Database;
use DomainException;
use PDO;
use Throwable;

class NotificationService
{
    public const SUPPORTED_CATEGORIES = [
        'shipment' => 'Shipments',
        'cod' => 'COD & Settlements',
        'return' => 'Returns',
        'account' => 'Account',
        'integration' => 'Integrations',
        'complaint' => 'Complaints',
    ];

    public function __construct(private Database $db) {}

    /**
     * Create a notification inside the given DB connection (or default).
     * Uses dedupe_key per merchant to prevent duplicate notifications.
     *
     * Returns the inserted notification ID, or null if skipped as duplicate.
     */
    public function create(
        int $merchantId,
        string $type,
        string $title,
        string $message,
        ?array $data = null,
        ?string $actionUrl = null,
        ?string $dedupeKey = null,
        ?int $userId = null,
        ?Database $db = null
    ): ?int {
        $conn = $db ?? $this->db;

        $normalizedType = mb_substr(trim($type), 0, 80);
        $normalizedTitle = mb_substr(trim($title), 0, 180);
        $normalizedMessage = trim($message);
        $normalizedUrl = $actionUrl !== null && trim($actionUrl) !== ''
            ? mb_substr(trim($actionUrl), 0, 255)
            : null;
        $normalizedDedupe = $dedupeKey !== null && trim($dedupeKey) !== ''
            ? mb_substr(trim($dedupeKey), 0, 191)
            : null;

        $jsonData = $data !== null
            ? json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
            : null;

        if ($normalizedDedupe !== null) {
            $stmt = $conn->query(
                'INSERT IGNORE INTO notifications (
                    merchant_id, user_id, type, title, message, data, action_url, dedupe_key
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $merchantId,
                    $userId,
                    $normalizedType,
                    $normalizedTitle,
                    $normalizedMessage,
                    $jsonData,
                    $normalizedUrl,
                    $normalizedDedupe,
                ]
            );

            if ($stmt->rowCount() === 0) {
                return null;
            }

            return (int) $conn->pdo()->lastInsertId();
        }

        return (int) $conn->insert(
            'INSERT INTO notifications (
                merchant_id, user_id, type, title, message, data, action_url, dedupe_key
            ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL)',
            [
                $merchantId,
                $userId,
                $normalizedType,
                $normalizedTitle,
                $normalizedMessage,
                $jsonData,
                $normalizedUrl,
            ]
        );
    }

    /**
     * Best-effort notification creation that never interrupts the primary operation.
     */
    public function createSafe(
        int $merchantId,
        string $type,
        string $title,
        string $message,
        ?array $data = null,
        ?string $actionUrl = null,
        ?string $dedupeKey = null,
        ?int $userId = null,
        ?Database $db = null
    ): ?int {
        try {
            return $this->create(
                $merchantId,
                $type,
                $title,
                $message,
                $data,
                $actionUrl,
                $dedupeKey,
                $userId,
                $db
            );
        } catch (Throwable $e) {
            error_log('NotificationService::createSafe failed: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Map legitimate shipment / return events to merchant notifications.
     * Prevents duplicates per shipment + transition via dedupe_key.
     */
    public function notifyShipmentEvent(
        Database $db,
        int $shipmentId,
        int $merchantId,
        string $eventType,
        string $status,
        string $description = ''
    ): ?int {
        $map = [
            'shipment_booked' => ['shipment.booked', 'Shipment Booked'],
            'pickup_requested' => ['shipment.pickup_requested', 'Pickup Requested'],
            'picked_up' => ['shipment.picked_up', 'Shipment Picked Up'],
            'received_at_hub' => ['shipment.received_at_hub', 'Shipment Received at Hub'],
            'in_transit' => ['shipment.in_transit', 'Shipment In Transit'],
            'out_for_delivery' => ['shipment.out_for_delivery', 'Out for Delivery'],
            'delivered' => ['shipment.delivered', 'Shipment Delivered'],
            'delivery_failed' => ['shipment.failed', 'Delivery Attempt Failed'],
            'awaiting_advice' => ['shipment.advice_required', 'Merchant Advice Required'],
            'rto' => ['shipment.rto', 'Shipment Returned / RTO'],
            'returned' => ['shipment.rto', 'Shipment Returned / RTO'],
            'shipment_cancelled' => ['shipment.cancelled', 'Shipment Cancelled'],
            'return_requested' => ['return.requested', 'Return Request Created'],
            'return_picked_up' => ['return.picked_up', 'Return Shipment Picked Up'],
            'return_in_transit' => ['return.in_transit', 'Return Shipment In Transit'],
            'return_received_at_branch' => ['return.received_at_branch', 'Return Received at Branch'],
            'return_handed_over' => ['return.handed_over', 'Return Handed Over'],
        ];

        $eventKey = strtolower(trim($eventType));
        $statusKey = strtolower(trim($status));

        $matched = $map[$eventKey] ?? ($map[$statusKey] ?? null);
        if ($matched === null) {
            return null;
        }

        [$notificationType, $title] = $matched;

        $shipment = $db->fetchOne(
            'SELECT tracking_number FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$shipmentId, $merchantId]
        );

        $tracking = $shipment !== null ? (string) $shipment['tracking_number'] : "#{$shipmentId}";
        $actionUrl = $shipment !== null
            ? '/shipments/' . rawurlencode($tracking)
            : '/shipments';

        $message = match ($notificationType) {
            'shipment.booked' => "Your shipment {$tracking} has been successfully booked.",
            'shipment.pickup_requested' => "Pickup has been requested for shipment {$tracking}.",
            'shipment.picked_up' => "Your shipment {$tracking} has been picked up by the courier.",
            'shipment.received_at_hub' => "Your shipment {$tracking} has arrived at the sorting hub.",
            'shipment.in_transit' => "Your shipment {$tracking} is in transit to its destination.",
            'shipment.out_for_delivery' => "Your shipment {$tracking} is out for delivery.",
            'shipment.delivered' => "Your shipment {$tracking} has been successfully delivered.",
            'shipment.failed' => "Delivery attempt failed for shipment {$tracking}. Please review the shipment and provide advice.",
            'shipment.advice_required' => "Merchant advice is required for shipment {$tracking}.",
            'shipment.rto' => "Your shipment {$tracking} has been marked for return (RTO).",
            'shipment.cancelled' => "Your shipment {$tracking} has been cancelled.",
            'return.requested' => "A return request has been created for shipment {$tracking}.",
            'return.picked_up' => "Return shipment {$tracking} has been picked up.",
            'return.in_transit' => "Return shipment {$tracking} is in transit back to you.",
            'return.received_at_branch' => "Return shipment {$tracking} has been received at the branch.",
            'return.handed_over' => "Return shipment {$tracking} has been handed over to you.",
            default => $description !== '' ? $description : "Shipment {$tracking} status updated to {$status}.",
        };

        $dedupeKey = "shipment:{$shipmentId}:{$notificationType}";

        return $this->createSafe(
            merchantId: $merchantId,
            type: $notificationType,
            title: $title,
            message: $message,
            data: [
                'shipment_id' => $shipmentId,
                'tracking_number' => $tracking,
                'event_type' => $eventKey,
                'status' => $statusKey,
            ],
            actionUrl: $actionUrl,
            dedupeKey: $dedupeKey,
            userId: null,
            db: $db
        );
    }

    /**
     * Paginated list of notifications scoped strictly to merchant + recipient user.
     */
    public function list(int $merchantId, int $userId, array $filters = []): array
    {
        $pdo = $this->db->pdo();

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(50, max(1, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $where = [
            'merchant_id = :merchant_id',
            '(user_id IS NULL OR user_id = :user_id)',
        ];
        $params = [
            'merchant_id' => $merchantId,
            'user_id' => $userId,
        ];

        $readFilter = strtolower(trim((string) ($filters['status'] ?? $filters['read'] ?? '')));
        if ($readFilter === 'unread' || $readFilter === 'false' || $readFilter === '0') {
            $where[] = 'read_at IS NULL';
        } elseif ($readFilter === 'read' || $readFilter === 'true' || $readFilter === '1') {
            $where[] = 'read_at IS NOT NULL';
        }

        if (!empty($filters['type'])) {
            $rawType = trim((string) $filters['type']);
            if (str_contains($rawType, '.')) {
                $where[] = 'type = :type_exact';
                $params['type_exact'] = $rawType;
            } elseif (array_key_exists($rawType, self::SUPPORTED_CATEGORIES)) {
                $where[] = 'type LIKE :type_prefix';
                $params['type_prefix'] = $rawType . '.%';
            }
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM notifications WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT id, merchant_id, user_id, type, title, message, data, action_url, read_at, created_at, updated_at
                FROM notifications
                WHERE {$whereSql}
                ORDER BY created_at DESC, id DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value, is_int($value) ? PDO::PARAM_INT : PDO::PARAM_STR);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map([$this, 'formatNotification'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'notifications' => $items,
            'unread_count' => $this->unreadCount($merchantId, $userId),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    /**
     * Efficient indexed unread count query (never loads full records).
     */
    public function unreadCount(int $merchantId, int $userId): int
    {
        $row = $this->db->fetchOne(
            'SELECT COUNT(*) AS unread_count
             FROM notifications
             WHERE merchant_id = ?
               AND (user_id IS NULL OR user_id = ?)
               AND read_at IS NULL',
            [$merchantId, $userId]
        );

        return (int) ($row['unread_count'] ?? 0);
    }

    /**
     * Mark a single notification as read if owned by the merchant/user.
     */
    public function markAsRead(int $merchantId, int $userId, int $notificationId): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM notifications
             WHERE id = ? AND merchant_id = ? AND (user_id IS NULL OR user_id = ?)
             LIMIT 1',
            [$notificationId, $merchantId, $userId]
        );

        if ($existing === null) {
            throw new DomainException('Notification not found.', 404);
        }

        if ($existing['read_at'] === null) {
            $this->db->execute(
                'UPDATE notifications
                 SET read_at = NOW()
                 WHERE id = ? AND merchant_id = ? AND (user_id IS NULL OR user_id = ?) AND read_at IS NULL',
                [$notificationId, $merchantId, $userId]
            );
        }

        $updated = $this->db->fetchOne(
            'SELECT * FROM notifications WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$notificationId, $merchantId]
        );

        return [
            'notification' => $this->formatNotification($updated ?? $existing),
            'unread_count' => $this->unreadCount($merchantId, $userId),
        ];
    }

    /**
     * Mark all applicable unread notifications as read for this merchant user.
     */
    public function markAllAsRead(int $merchantId, int $userId): array
    {
        $updatedCount = $this->db->execute(
            'UPDATE notifications
             SET read_at = NOW()
             WHERE merchant_id = ?
               AND (user_id IS NULL OR user_id = ?)
               AND read_at IS NULL',
            [$merchantId, $userId]
        );

        return [
            'updated_count' => $updatedCount,
            'unread_count' => 0,
        ];
    }

    /**
     * Delete a notification only when owned by the merchant/user.
     */
    public function delete(int $merchantId, int $userId, int $notificationId): array
    {
        $affected = $this->db->execute(
            'DELETE FROM notifications
             WHERE id = ? AND merchant_id = ? AND (user_id IS NULL OR user_id = ?)',
            [$notificationId, $merchantId, $userId]
        );

        if ($affected === 0) {
            throw new DomainException('Notification not found.', 404);
        }

        return [
            'deleted_id' => $notificationId,
            'unread_count' => $this->unreadCount($merchantId, $userId),
        ];
    }

    private function formatNotification(array $row): array
    {
        $data = null;
        if ($row['data'] !== null) {
            $decoded = json_decode((string) $row['data'], true);
            $data = is_array($decoded) ? $decoded : null;
        }

        return [
            'id' => (int) $row['id'],
            'user_id' => $row['user_id'] !== null ? (int) $row['user_id'] : null,
            'type' => (string) $row['type'],
            'category' => explode('.', (string) $row['type'])[0] ?? 'general',
            'title' => (string) $row['title'],
            'message' => (string) $row['message'],
            'data' => $data,
            'action_url' => $row['action_url'],
            'is_read' => $row['read_at'] !== null,
            'read_at' => $row['read_at'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }
}
