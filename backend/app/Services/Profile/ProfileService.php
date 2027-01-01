<?php

declare(strict_types=1);

namespace Service\Profile;

use Database;
use DomainException;
use PDO;

class ProfileService
{
    public function __construct(private Database $db) {}

    public function getProfile(int $userId, int $merchantId): ?array
    {
        $statement = $this->db->pdo()->prepare(
            'SELECT
                users.id AS user_id,
                users.name,
                users.email,
                users.status AS user_status,
                merchants.id AS merchant_id,
                merchants.merchant_code,
                merchants.business_name,
                merchants.business_email,
                merchants.business_phone,
                merchants.business_address,
                merchants.city,
                merchants.country,
                merchants.status AS merchant_status
            FROM users
            INNER JOIN merchants ON merchants.id = users.merchant_id
            WHERE users.id = :user_id
              AND merchants.id = :merchant_id
            LIMIT 1'
        );

        $statement->execute([
            'user_id' => $userId,
            'merchant_id' => $merchantId,
        ]);

        $record = $statement->fetch(PDO::FETCH_ASSOC);

        if (!$record) {
            return null;
        }

        return [
            'user' => [
                'id' => (int) $record['user_id'],
                'name' => $record['name'],
                'email' => $record['email'],
                'status' => $record['user_status'],
            ],
            'merchant' => [
                'id' => (int) $record['merchant_id'],
                'merchant_code' => $record['merchant_code'],
                'business_name' => $record['business_name'],
                'business_email' => $record['business_email'],
                'business_phone' => $record['business_phone'],
                'business_address' => $record['business_address'],
                'city' => $record['city'] ?? '',
                'country' => $record['country'],
                'status' => $record['merchant_status'],
            ],
        ];
    }

    public function updateProfile(int $userId, array $data): array
    {
        $pdo = $this->db->pdo();
        $email = trim((string) $data['email']);
        $name = trim((string) $data['name']);

        $check = $pdo->prepare(
            'SELECT id FROM users WHERE email = :email AND id != :id LIMIT 1'
        );
        $check->execute([
            'email' => $email,
            'id' => $userId,
        ]);

        if ($check->fetch()) {
            throw new DomainException('This email address is already in use.', 409);
        }

        $update = $pdo->prepare(
            'UPDATE users
             SET name = :name,
                 email = :email
             WHERE id = :id'
        );
        $update->execute([
            'name' => $name,
            'email' => $email,
            'id' => $userId,
        ]);

        $statement = $pdo->prepare(
            'SELECT id, name, email, status FROM users WHERE id = :id LIMIT 1'
        );
        $statement->execute(['id' => $userId]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);

        return [
            'id' => (int) $user['id'],
            'name' => $user['name'],
            'email' => $user['email'],
            'status' => $user['status'],
        ];
    }

    public function updateMerchant(int $merchantId, array $data): array
    {
        $pdo = $this->db->pdo();
        $businessEmail = trim((string) $data['business_email']);

        $current = $this->db->fetchOne(
            'SELECT business_email, business_phone, status FROM merchants WHERE id = ? LIMIT 1',
            [$merchantId]
        );
        if ($current !== null && (string) $current['status'] === 'active') {
            $emailChanged = strcasecmp($businessEmail, (string) $current['business_email']) !== 0;
            $phoneChanged = trim((string) $data['business_phone']) !== (string) $current['business_phone'];
            if ($emailChanged || $phoneChanged) {
                throw new DomainException(
                    'Verified business email and phone cannot be changed directly. Please submit a Contact Change Request for approval.',
                    403
                );
            }
        }

        $check = $pdo->prepare(
            'SELECT id FROM merchants WHERE business_email = :business_email AND id != :id LIMIT 1'
        );
        $check->execute([
            'business_email' => $businessEmail,
            'id' => $merchantId,
        ]);

        if ($check->fetch()) {
            throw new DomainException('This business email is already in use.', 409);
        }

        $city = !empty($data['city']) ? trim((string) $data['city']) : null;

        $update = $pdo->prepare(
            'UPDATE merchants
             SET business_name = :business_name,
                 business_email = :business_email,
                 business_phone = :business_phone,
                 business_address = :business_address,
                 city = :city,
                 country = :country
             WHERE id = :id'
        );
        $update->execute([
            'business_name' => trim((string) $data['business_name']),
            'business_email' => $businessEmail,
            'business_phone' => trim((string) $data['business_phone']),
            'business_address' => trim((string) $data['business_address']),
            'city' => $city,
            'country' => trim((string) $data['country']),
            'id' => $merchantId,
        ]);

        $statement = $pdo->prepare(
            'SELECT
                id,
                merchant_code,
                business_name,
                business_email,
                business_phone,
                business_address,
                city,
                country,
                status
             FROM merchants
             WHERE id = :id
             LIMIT 1'
        );
        $statement->execute(['id' => $merchantId]);
        $merchant = $statement->fetch(PDO::FETCH_ASSOC);

        return [
            'id' => (int) $merchant['id'],
            'merchant_code' => $merchant['merchant_code'],
            'business_name' => $merchant['business_name'],
            'business_email' => $merchant['business_email'],
            'business_phone' => $merchant['business_phone'],
            'business_address' => $merchant['business_address'],
            'city' => $merchant['city'] ?? '',
            'country' => $merchant['country'],
            'status' => $merchant['status'],
        ];
    }

    public function changePassword(int $userId, string $currentPassword, string $newPassword): void
    {
        $user = $this->db->fetchOne(
            'SELECT id, password FROM users WHERE id = ? LIMIT 1',
            [$userId]
        );

        if ($user === null) {
            throw new DomainException('User account not found.', 404);
        }

        if (!password_verify($currentPassword, (string) $user['password'])) {
            throw new DomainException('Current password is incorrect.', 422);
        }

        if (password_verify($newPassword, (string) $user['password'])) {
            throw new DomainException('New password must be different from your current password.', 422);
        }

        $hashed = password_hash($newPassword, PASSWORD_DEFAULT);
        $this->db->execute(
            'UPDATE users SET password = ? WHERE id = ?',
            [$hashed, $userId]
        );
    }

    // -------------------------------------------------------------------------
    // Pickup Addresses
    // -------------------------------------------------------------------------

    public function listPickupAddresses(int $merchantId): array
    {
        $rows = $this->db->fetchAll(
            'SELECT * FROM merchant_pickup_addresses
             WHERE merchant_id = ?
             ORDER BY is_default DESC, created_at DESC, id DESC',
            [$merchantId]
        );

        return array_map([$this, 'formatPickupAddress'], $rows);
    }

    public function getPickupAddressById(int $merchantId, int $id): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT * FROM merchant_pickup_addresses WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        return $row !== null ? $this->formatPickupAddress($row) : null;
    }

    /**
     * @throws \Throwable
     */
    public function createPickupAddress(int $merchantId, array $data): array
    {
        $count = (int) ($this->db->fetchOne(
            'SELECT COUNT(*) AS cnt FROM merchant_pickup_addresses WHERE merchant_id = ?',
            [$merchantId]
        )['cnt'] ?? 0);

        $isDefault = !empty($data['is_default']) || $count === 0;

        return $this->db->transaction(function (Database $db) use ($merchantId, $data, $isDefault) {
            if ($isDefault) {
                $db->execute(
                    'UPDATE merchant_pickup_addresses SET is_default = 0 WHERE merchant_id = ?',
                    [$merchantId]
                );
            }

            $id = (int) $db->insert(
                'INSERT INTO merchant_pickup_addresses (
                    merchant_id, label, sender_name, sender_phone, pickup_city, pickup_address, is_default
                ) VALUES (?, ?, ?, ?, ?, ?, ?)',
                [
                    $merchantId,
                    trim((string) $data['label']),
                    trim((string) $data['sender_name']),
                    trim((string) $data['sender_phone']),
                    trim((string) $data['pickup_city']),
                    trim((string) $data['pickup_address']),
                    $isDefault ? 1 : 0,
                ]
            );

            $row = $db->fetchOne('SELECT * FROM merchant_pickup_addresses WHERE id = ?', [$id]);
            return $this->formatPickupAddress($row);
        });
    }

    /**
     * @throws \Throwable
     */
    public function updatePickupAddress(int $merchantId, int $id, array $data): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM merchant_pickup_addresses WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Pickup address not found.', 404);
        }

        $isDefault = isset($data['is_default'])
            ? (bool) $data['is_default']
            : (bool) $existing['is_default'];

        return $this->db->transaction(function (Database $db) use ($merchantId, $id, $data, $isDefault) {
            if ($isDefault) {
                $db->execute(
                    'UPDATE merchant_pickup_addresses SET is_default = 0 WHERE merchant_id = ?',
                    [$merchantId]
                );
            }

            $db->execute(
                'UPDATE merchant_pickup_addresses
                 SET label = ?, sender_name = ?, sender_phone = ?, pickup_city = ?, pickup_address = ?, is_default = ?
                 WHERE id = ? AND merchant_id = ?',
                [
                    trim((string) $data['label']),
                    trim((string) $data['sender_name']),
                    trim((string) $data['sender_phone']),
                    trim((string) $data['pickup_city']),
                    trim((string) $data['pickup_address']),
                    $isDefault ? 1 : 0,
                    $id,
                    $merchantId,
                ]
            );

            $row = $db->fetchOne('SELECT * FROM merchant_pickup_addresses WHERE id = ?', [$id]);
            return $this->formatPickupAddress($row);
        });
    }

    /**
     * @throws \Throwable
     */
    public function setDefaultPickupAddress(int $merchantId, int $id): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM merchant_pickup_addresses WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Pickup address not found.', 404);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $id) {
            $db->execute(
                'UPDATE merchant_pickup_addresses SET is_default = 0 WHERE merchant_id = ?',
                [$merchantId]
            );
            $db->execute(
                'UPDATE merchant_pickup_addresses SET is_default = 1 WHERE id = ? AND merchant_id = ?',
                [$id, $merchantId]
            );

            $row = $db->fetchOne('SELECT * FROM merchant_pickup_addresses WHERE id = ?', [$id]);
            return $this->formatPickupAddress($row);
        });
    }

    /**
     * @throws \Throwable
     */
    public function deletePickupAddress(int $merchantId, int $id): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM merchant_pickup_addresses WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Pickup address not found.', 404);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $id, $existing) {
            $db->execute(
                'DELETE FROM merchant_pickup_addresses WHERE id = ? AND merchant_id = ?',
                [$id, $merchantId]
            );

            if ((bool) $existing['is_default']) {
                $next = $db->fetchOne(
                    'SELECT id FROM merchant_pickup_addresses WHERE merchant_id = ? ORDER BY created_at DESC, id DESC LIMIT 1',
                    [$merchantId]
                );
                if ($next !== null) {
                    $db->execute(
                        'UPDATE merchant_pickup_addresses SET is_default = 1 WHERE id = ?',
                        [(int) $next['id']]
                    );
                }
            }

            return $this->formatPickupAddress($existing);
        });
    }

    private function formatPickupAddress(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'label' => (string) $row['label'],
            'sender_name' => (string) $row['sender_name'],
            'sender_phone' => (string) $row['sender_phone'],
            'pickup_city' => (string) $row['pickup_city'],
            'pickup_address' => (string) $row['pickup_address'],
            'is_default' => (bool) $row['is_default'],
            'created_at' => (string) $row['created_at'],
            'updated_at' => (string) $row['updated_at'],
        ];
    }

    // -------------------------------------------------------------------------
    // Printing Preferences
    // -------------------------------------------------------------------------

    public function getPrintPreferences(int $merchantId): array
    {
        $row = $this->db->fetchOne(
            'SELECT * FROM merchant_print_preferences WHERE merchant_id = ? LIMIT 1',
            [$merchantId]
        );

        if ($row === null) {
            return [
                'default_label_size' => '4x6',
                'copies_per_parcel' => 1,
                'consignee_only' => false,
                'hide_contents_in_consignee_only' => true,
                'hide_charges_in_consignee_only' => true,
            ];
        }

        return [
            'default_label_size' => (string) $row['default_label_size'],
            'copies_per_parcel' => (int) $row['copies_per_parcel'],
            'consignee_only' => (bool) $row['consignee_only'],
            'hide_contents_in_consignee_only' => (bool) $row['hide_contents_in_consignee_only'],
            'hide_charges_in_consignee_only' => (bool) $row['hide_charges_in_consignee_only'],
        ];
    }

    public function updatePrintPreferences(int $merchantId, array $data): array
    {
        $allowedSizes = ['4x6', 'a4_2up', 'a4_4up'];
        $labelSize = (string) ($data['default_label_size'] ?? '4x6');
        if (!in_array($labelSize, $allowedSizes, true)) {
            throw new DomainException('Default AWB label size must be 4x6, a4_2up, or a4_4up.', 422);
        }

        $copies = (int) ($data['copies_per_parcel'] ?? 1);
        if ($copies < 1 || $copies > 5) {
            throw new DomainException('Copies per parcel must be between 1 and 5.', 422);
        }

        $consigneeOnly = filter_var($data['consignee_only'] ?? false, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
        $hideContents = filter_var($data['hide_contents_in_consignee_only'] ?? true, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;
        $hideCharges = filter_var($data['hide_charges_in_consignee_only'] ?? true, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;

        $this->db->execute(
            'INSERT INTO merchant_print_preferences (
                merchant_id, default_label_size, copies_per_parcel,
                consignee_only, hide_contents_in_consignee_only, hide_charges_in_consignee_only
            ) VALUES (?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                default_label_size = VALUES(default_label_size),
                copies_per_parcel = VALUES(copies_per_parcel),
                consignee_only = VALUES(consignee_only),
                hide_contents_in_consignee_only = VALUES(hide_contents_in_consignee_only),
                hide_charges_in_consignee_only = VALUES(hide_charges_in_consignee_only)',
            [$merchantId, $labelSize, $copies, $consigneeOnly, $hideContents, $hideCharges]
        );

        return $this->getPrintPreferences($merchantId);
    }
}
