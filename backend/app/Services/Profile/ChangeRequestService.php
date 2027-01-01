<?php

declare(strict_types=1);

namespace Service\Profile;

use Database;
use DomainException;
use PDO;
use Service\Notification\NotificationService;
use Throwable;

class ChangeRequestService
{
    public const TYPES = ['contact_change', 'bank_account_change'];
    public const STATUSES = ['pending', 'approved', 'rejected', 'withdrawn'];

    public function __construct(private Database $db) {}

    /**
     * Paginated list of change requests scoped strictly to the authenticated merchant.
     */
    public function list(int $merchantId, array $filters = []): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(5, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $clauses = ['cr.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['request_type']) && in_array($filters['request_type'], self::TYPES, true)) {
            $clauses[] = 'cr.request_type = :request_type';
            $params['request_type'] = $filters['request_type'];
        }

        if (!empty($filters['status']) && in_array($filters['status'], self::STATUSES, true)) {
            $clauses[] = 'cr.status = :status';
            $params['status'] = $filters['status'];
        }

        if (!empty($filters['search'])) {
            $like = '%' . trim((string) $filters['search']) . '%';
            $clauses[] = '(cr.request_reference LIKE :s_ref OR cr.reason LIKE :s_reason)';
            $params['s_ref'] = $like;
            $params['s_reason'] = $like;
        }

        $whereSql = implode(' AND ', $clauses);

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS cnt FROM change_requests cr WHERE {$whereSql}",
            $params
        );
        $total = (int) ($countRow['cnt'] ?? 0);

        $stmt = $this->db->pdo()->prepare(
            "SELECT cr.*, u.name AS requested_by_name
             FROM change_requests cr
             LEFT JOIN users u ON u.id = cr.requested_by_user_id
             WHERE {$whereSql}
             ORDER BY (CASE WHEN cr.status = 'pending' THEN 0 ELSE 1 END) ASC, cr.created_at DESC, cr.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $summaryRow = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_count,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
                COALESCE(SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END), 0) AS approved_count,
                COALESCE(SUM(CASE WHEN status = 'withdrawn' THEN 1 ELSE 0 END), 0) AS withdrawn_count,
                COALESCE(SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected_count
             FROM change_requests
             WHERE merchant_id = ?",
            [$merchantId]
        );

        return [
            'requests' => array_map([$this, 'formatRequest'], $stmt->fetchAll(PDO::FETCH_ASSOC)),
            'summary' => [
                'total_count' => (int) ($summaryRow['total_count'] ?? 0),
                'pending_count' => (int) ($summaryRow['pending_count'] ?? 0),
                'approved_count' => (int) ($summaryRow['approved_count'] ?? 0),
                'withdrawn_count' => (int) ($summaryRow['withdrawn_count'] ?? 0),
                'rejected_count' => (int) ($summaryRow['rejected_count'] ?? 0),
            ],
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function getById(int $merchantId, int $id): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT cr.*, u.name AS requested_by_name
             FROM change_requests cr
             LEFT JOIN users u ON u.id = cr.requested_by_user_id
             WHERE cr.id = ? AND cr.merchant_id = ?
             LIMIT 1',
            [$id, $merchantId]
        );

        return $row !== null ? $this->formatRequest($row) : null;
    }

    /**
     * Submit a contact/business details change request with before/after snapshot and mandatory reason.
     *
     * @throws Throwable
     */
    public function createContactChangeRequest(int $merchantId, int $userId, array $data): array
    {
        $reason = $this->validateReason($data['reason'] ?? null);

        $merchant = $this->db->fetchOne(
            'SELECT id, business_name, business_email, business_phone, business_address, city, country
             FROM merchants
             WHERE id = ?
             LIMIT 1',
            [$merchantId]
        );

        if ($merchant === null) {
            throw new DomainException('Merchant record not found.', 404);
        }

        $pendingExisting = $this->db->fetchOne(
            "SELECT id, request_reference FROM change_requests
             WHERE merchant_id = ? AND request_type = 'contact_change' AND status = 'pending'
             LIMIT 1",
            [$merchantId]
        );
        if ($pendingExisting !== null) {
            throw new DomainException(
                "You already have a pending contact change request ({$pendingExisting['request_reference']}). Withdraw it first to submit a new one.",
                422
            );
        }

        $before = [
            'business_email' => (string) $merchant['business_email'],
            'business_phone' => (string) $merchant['business_phone'],
            'business_address' => (string) $merchant['business_address'],
            'city' => (string) ($merchant['city'] ?? ''),
            'country' => (string) $merchant['country'],
        ];

        $newEmail = trim((string) ($data['business_email'] ?? $before['business_email']));
        $newPhone = trim((string) ($data['business_phone'] ?? $before['business_phone']));
        $newAddress = trim((string) ($data['business_address'] ?? $before['business_address']));
        $newCity = trim((string) ($data['city'] ?? $before['city']));
        $newCountry = trim((string) ($data['country'] ?? $before['country']));

        if (!filter_var($newEmail, FILTER_VALIDATE_EMAIL)) {
            throw new DomainException('Please provide a valid business email address.', 422);
        }
        if ($newPhone === '' || strlen($newPhone) > 30) {
            throw new DomainException('Please provide a valid business phone number.', 422);
        }
        if ($newAddress === '' || strlen($newAddress) > 500) {
            throw new DomainException('Business address is required (max 500 characters).', 422);
        }
        if ($newCountry === '') {
            throw new DomainException('Country is required.', 422);
        }

        $after = [
            'business_email' => $newEmail,
            'business_phone' => $newPhone,
            'business_address' => $newAddress,
            'city' => $newCity,
            'country' => $newCountry,
        ];

        if ($before === $after) {
            throw new DomainException('No changes detected. Please modify at least one contact field.', 422);
        }

        if ($newEmail !== $before['business_email']) {
            $dupEmail = $this->db->fetchOne(
                'SELECT id FROM merchants WHERE business_email = ? AND id != ? LIMIT 1',
                [$newEmail, $merchantId]
            );
            if ($dupEmail !== null) {
                throw new DomainException('This business email is already used by another merchant.', 409);
            }
        }

        $reference = $this->generateReference();
        $id = (int) $this->db->insert(
            'INSERT INTO change_requests (
                merchant_id, requested_by_user_id, target_bank_account_id,
                request_reference, request_type, before_values, after_values, reason, status
            ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)',
            [
                $merchantId,
                $userId,
                $reference,
                'contact_change',
                json_encode($before, JSON_UNESCAPED_UNICODE),
                json_encode($after, JSON_UNESCAPED_UNICODE),
                $reason,
                'pending',
            ]
        );

        return $this->getById($merchantId, $id);
    }

    /**
     * Submit a bank account / IBAN change request with before/after snapshot and mandatory reason.
     *
     * @throws Throwable
     */
    public function createBankChangeRequest(int $merchantId, int $userId, array $data): array
    {
        $reason = $this->validateReason($data['reason'] ?? null);

        $targetId = !empty($data['target_bank_account_id']) ? (int) $data['target_bank_account_id'] : null;
        $before = null;

        if ($targetId !== null) {
            $existingBank = $this->db->fetchOne(
                'SELECT * FROM merchant_bank_accounts WHERE id = ? AND merchant_id = ? LIMIT 1',
                [$targetId, $merchantId]
            );
            if ($existingBank === null) {
                throw new DomainException('Selected bank account not found.', 404);
            }

            $pendingForBank = $this->db->fetchOne(
                "SELECT id, request_reference FROM change_requests
                 WHERE merchant_id = ? AND request_type = 'bank_account_change'
                   AND target_bank_account_id = ? AND status = 'pending'
                 LIMIT 1",
                [$merchantId, $targetId]
            );
            if ($pendingForBank !== null) {
                throw new DomainException(
                    "There is already a pending change request ({$pendingForBank['request_reference']}) for this bank account.",
                    422
                );
            }

            $before = [
                'bank_name' => (string) $existingBank['bank_name'],
                'account_title' => (string) $existingBank['account_title'],
                'account_number' => (string) $existingBank['account_number'],
                'iban' => (string) ($existingBank['iban'] ?? ''),
                'branch_name' => (string) ($existingBank['branch_name'] ?? ''),
                'branch_code' => (string) ($existingBank['branch_code'] ?? ''),
            ];
        }

        $bankName = trim((string) ($data['bank_name'] ?? ''));
        $accountTitle = trim((string) ($data['account_title'] ?? ''));
        $accountNumber = trim((string) ($data['account_number'] ?? ''));
        $iban = strtoupper(preg_replace('/\s+/', '', (string) ($data['iban'] ?? '')) ?? '');
        $branchName = trim((string) ($data['branch_name'] ?? ''));
        $branchCode = trim((string) ($data['branch_code'] ?? ''));

        if (strlen($bankName) < 2 || strlen($bankName) > 150) {
            throw new DomainException('Bank name must be between 2 and 150 characters.', 422);
        }
        if (strlen($accountTitle) < 2 || strlen($accountTitle) > 150) {
            throw new DomainException('Account title must be between 2 and 150 characters.', 422);
        }
        if (strlen($accountNumber) < 5 || strlen($accountNumber) > 100) {
            throw new DomainException('Account number must be between 5 and 100 characters.', 422);
        }
        if ($iban !== '' && (strlen($iban) < 10 || strlen($iban) > 34 || !preg_match('/^[A-Z0-9]+$/', $iban))) {
            throw new DomainException('IBAN must be 10–34 alphanumeric characters.', 422);
        }

        $after = [
            'bank_name' => $bankName,
            'account_title' => $accountTitle,
            'account_number' => $accountNumber,
            'iban' => $iban,
            'branch_name' => $branchName,
            'branch_code' => $branchCode,
        ];

        if ($before !== null && $before === $after) {
            throw new DomainException('No changes detected compared to the current bank account.', 422);
        }

        $reference = $this->generateReference();
        $id = (int) $this->db->insert(
            'INSERT INTO change_requests (
                merchant_id, requested_by_user_id, target_bank_account_id,
                request_reference, request_type, before_values, after_values, reason, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $merchantId,
                $userId,
                $targetId,
                $reference,
                'bank_account_change',
                $before !== null ? json_encode($before, JSON_UNESCAPED_UNICODE) : null,
                json_encode($after, JSON_UNESCAPED_UNICODE),
                $reason,
                'pending',
            ]
        );

        return $this->getById($merchantId, $id);
    }

    /**
     * Allow a merchant to withdraw their own pending change request.
     *
     * @throws Throwable
     */
    public function withdraw(int $merchantId, int $id): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM change_requests WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Change request not found.', 404);
        }

        if ((string) $existing['status'] !== 'pending') {
            throw new DomainException('Only pending change requests can be withdrawn.', 422);
        }

        $this->db->execute(
            "UPDATE change_requests
             SET status = 'withdrawn', withdrawn_at = NOW()
             WHERE id = ? AND merchant_id = ?",
            [$id, $merchantId]
        );

        return $this->getById($merchantId, $id);
    }

    /**
     * TRUSTED BACKEND OPERATION ONLY — Do NOT expose directly to merchant HTTP routes.
     * Approves a pending change request and atomically applies `after_values` to the
     * merchant or bank account record.
     *
     * @throws Throwable
     */
    public function approve(int $id, ?string $adminNotes = null): array
    {
        return $this->db->transaction(function (Database $db) use ($id, $adminNotes) {
            $req = $db->fetchOne(
                'SELECT * FROM change_requests WHERE id = ? FOR UPDATE',
                [$id]
            );

            if ($req === null) {
                throw new DomainException('Change request not found.', 404);
            }

            if ((string) $req['status'] !== 'pending') {
                throw new DomainException('Only pending change requests can be approved.', 422);
            }

            $merchantId = (int) $req['merchant_id'];
            $after = json_decode((string) $req['after_values'], true) ?? [];

            if ($req['request_type'] === 'contact_change') {
                $db->execute(
                    'UPDATE merchants
                     SET business_email = ?, business_phone = ?, business_address = ?, city = ?, country = ?
                     WHERE id = ?',
                    [
                        $after['business_email'] ?? '',
                        $after['business_phone'] ?? '',
                        $after['business_address'] ?? '',
                        ($after['city'] ?? '') !== '' ? $after['city'] : null,
                        $after['country'] ?? 'Pakistan',
                        $merchantId,
                    ]
                );
            } elseif ($req['request_type'] === 'bank_account_change') {
                $targetId = $req['target_bank_account_id'] !== null ? (int) $req['target_bank_account_id'] : null;
                if ($targetId !== null) {
                    $db->execute(
                        "UPDATE merchant_bank_accounts
                         SET bank_name = ?, account_title = ?, account_number = ?, iban = ?, branch_name = ?, branch_code = ?, status = 'verified', verified_at = NOW()
                         WHERE id = ? AND merchant_id = ?",
                        [
                            $after['bank_name'] ?? '',
                            $after['account_title'] ?? '',
                            $after['account_number'] ?? '',
                            ($after['iban'] ?? '') !== '' ? $after['iban'] : null,
                            ($after['branch_name'] ?? '') !== '' ? $after['branch_name'] : null,
                            ($after['branch_code'] ?? '') !== '' ? $after['branch_code'] : null,
                            $targetId,
                            $merchantId,
                        ]
                    );
                } else {
                    $db->insert(
                        "INSERT INTO merchant_bank_accounts (
                            merchant_id, bank_name, account_title, account_number, iban,
                            branch_name, branch_code, is_default, status, verified_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 'verified', NOW())",
                        [
                            $merchantId,
                            $after['bank_name'] ?? '',
                            $after['account_title'] ?? '',
                            $after['account_number'] ?? '',
                            ($after['iban'] ?? '') !== '' ? $after['iban'] : null,
                            ($after['branch_name'] ?? '') !== '' ? $after['branch_name'] : null,
                            ($after['branch_code'] ?? '') !== '' ? $after['branch_code'] : null,
                        ]
                    );
                }
            }

            $db->execute(
                "UPDATE change_requests
                 SET status = 'approved', admin_notes = ?, reviewed_at = NOW()
                 WHERE id = ?",
                [$adminNotes !== null && trim($adminNotes) !== '' ? trim($adminNotes) : null, $id]
            );

            $isBank = $req['request_type'] === 'bank_account_change';
            (new NotificationService($db))->createSafe(
                merchantId: $merchantId,
                type: $isBank ? 'account.bank_change_approved' : 'account.contact_change_approved',
                title: $isBank ? 'Bank Change Request Approved' : 'Profile Change Request Approved',
                message: $isBank
                    ? 'Your bank account change request has been approved and applied.'
                    : 'Your merchant contact change request has been approved and applied.',
                data: ['change_request_id' => $id, 'request_type' => $req['request_type']],
                actionUrl: '/profile',
                dedupeKey: "change_request:{$id}:approved",
                db: $db
            );

            $row = $db->fetchOne(
                'SELECT cr.*, u.name AS requested_by_name
                 FROM change_requests cr
                 LEFT JOIN users u ON u.id = cr.requested_by_user_id
                 WHERE cr.id = ?',
                [$id]
            );
            return $this->formatRequest($row);
        });
    }

    private function validateReason(mixed $value): string
    {
        $reason = trim((string) ($value ?? ''));
        if (mb_strlen($reason) < 10) {
            throw new DomainException('Please provide a clear reason (at least 10 characters).', 422);
        }
        if (mb_strlen($reason) > 1000) {
            throw new DomainException('Reason must not exceed 1000 characters.', 422);
        }
        return $reason;
    }

    private function formatRequest(array $row): array
    {
        $before = !empty($row['before_values'])
            ? json_decode((string) $row['before_values'], true)
            : null;
        $after = !empty($row['after_values'])
            ? json_decode((string) $row['after_values'], true)
            : [];

        if ($row['request_type'] === 'bank_account_change') {
            $before = is_array($before) ? $this->maskBankPayload($before) : null;
            $after = is_array($after) ? $this->maskBankPayload($after) : [];
        }

        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'target_bank_account_id' => $row['target_bank_account_id'] !== null ? (int) $row['target_bank_account_id'] : null,
            'request_reference' => (string) $row['request_reference'],
            'request_type' => (string) $row['request_type'],
            'before_values' => $before,
            'after_values' => $after,
            'reason' => (string) $row['reason'],
            'status' => (string) $row['status'],
            'admin_notes' => $row['admin_notes'],
            'requested_by_name' => $row['requested_by_name'] ?? null,
            'reviewed_at' => $row['reviewed_at'],
            'withdrawn_at' => $row['withdrawn_at'],
            'created_at' => (string) $row['created_at'],
            'updated_at' => (string) $row['updated_at'],
        ];
    }

    private function maskBankPayload(array $payload): array
    {
        if (!empty($payload['account_number'])) {
            $payload['account_number'] = $this->maskValue((string) $payload['account_number']);
        }
        if (!empty($payload['iban'])) {
            $payload['iban'] = $this->maskValue((string) $payload['iban']);
        }
        return $payload;
    }

    private function maskValue(string $value): string
    {
        $clean = trim($value);
        $len = strlen($clean);
        if ($len <= 4) {
            return str_repeat('*', max(0, $len));
        }
        return str_repeat('*', min(8, $len - 4)) . substr($clean, -4);
    }

    private function generateReference(): string
    {
        return sprintf('CHG-%s-%s', date('Ymd'), strtoupper(bin2hex(random_bytes(3))));
    }
}
