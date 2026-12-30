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
}
