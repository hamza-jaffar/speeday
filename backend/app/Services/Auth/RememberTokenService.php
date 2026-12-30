<?php

declare(strict_types=1);

namespace Service\Auth;

use Database;
use PDO;

class RememberTokenService
{
    public function __construct(private Database $db) {}

    /**
     * Issue a new persistent remember-me token for the given user.
     */
    public function issue(int $userId): void
    {
        $rawToken = bin2hex(random_bytes(32));
        $hashedToken = hash('sha256', $rawToken);

        $statement = $this->db->pdo()->prepare(
            'UPDATE users SET remember_token = :token WHERE id = :id'
        );
        $statement->execute([
            'token' => $hashedToken,
            'id' => $userId,
        ]);

        $lifetime = (int) config('app.remember_me.lifetime', 60 * 60 * 24 * 30);

        $this->setCookie("{$userId}|{$rawToken}", time() + $lifetime);
    }

    /**
     * Clear the remember-me cookie and optionally revoke the stored token.
     */
    public function clear(?int $userId = null): void
    {
        if ($userId !== null) {
            $statement = $this->db->pdo()->prepare(
                'UPDATE users SET remember_token = NULL WHERE id = :id'
            );
            $statement->execute(['id' => $userId]);
        }

        $this->setCookie('', time() - 3600);
    }

    /**
     * Attempt to restore an authenticated session from the remember-me cookie.
     *
     * @return array{user: array<string, mixed>, merchant: array<string, mixed>}|null
     */
    public function attemptSessionRestore(): ?array
    {
        $cookieName = (string) config('app.remember_me.cookie_name', 'SPEEDAY_REMEMBER_TOKEN');
        $cookieValue = $_COOKIE[$cookieName] ?? '';

        if (!is_string($cookieValue) || $cookieValue === '' || !str_contains($cookieValue, '|')) {
            return null;
        }

        [$userIdRaw, $rawToken] = explode('|', $cookieValue, 2);

        if (!ctype_digit($userIdRaw) || (int) $userIdRaw <= 0 || !preg_match('/^[a-f0-9]{64}$/', $rawToken)) {
            $this->clear();
            return null;
        }

        $userId = (int) $userIdRaw;

        $statement = $this->db->pdo()->prepare(
            'SELECT
                users.id AS user_id,
                users.name,
                users.email,
                users.status AS user_status,
                users.remember_token,
                merchants.id AS merchant_id,
                merchants.business_name,
                merchants.merchant_code,
                merchants.status AS merchant_status
            FROM users
            INNER JOIN merchants ON merchants.id = users.merchant_id
            WHERE users.id = :user_id
            LIMIT 1'
        );

        $statement->execute(['user_id' => $userId]);
        $record = $statement->fetch(PDO::FETCH_ASSOC);

        if (
            !$record ||
            empty($record['remember_token']) ||
            !hash_equals((string) $record['remember_token'], hash('sha256', $rawToken)) ||
            $record['user_status'] !== 'active' ||
            $record['merchant_status'] !== 'active'
        ) {
            $this->clear();
            return null;
        }

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }

        $_SESSION['user_id'] = (int) $record['user_id'];
        $_SESSION['merchant_id'] = (int) $record['merchant_id'];
        $_SESSION['authenticated'] = true;

        return [
            'user' => [
                'id' => (int) $record['user_id'],
                'name' => $record['name'],
                'email' => $record['email'],
                'status' => $record['user_status'],
            ],
            'merchant' => [
                'id' => (int) $record['merchant_id'],
                'business_name' => $record['business_name'],
                'merchant_code' => $record['merchant_code'],
                'status' => $record['merchant_status'],
            ],
        ];
    }

    private function setCookie(string $value, int $expires): void
    {
        $cookieName = (string) config('app.remember_me.cookie_name', 'SPEEDAY_REMEMBER_TOKEN');

        setcookie($cookieName, $value, [
            'expires' => $expires,
            'path' => '/',
            'domain' => '',
            'secure' => (bool) config('app.session.secure', false),
            'httponly' => true,
            'samesite' => (string) config('app.session.samesite', 'Lax'),
        ]);
    }
}
