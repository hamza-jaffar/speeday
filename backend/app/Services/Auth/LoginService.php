<?php

namespace Service\Auth;

use Core\RequestContext;
use Database;

class LoginService
{
    private RememberTokenService $rememberTokenService;

    public function __construct(
        private Database $db,
    ) {
        $this->rememberTokenService = new RememberTokenService($db);
    }

    /**
     * @throws \Exception
     */
    public function login(array $credentials): array
    {
        $pdo = $this->db->pdo();

        $statement = $pdo->prepare(
            'SELECT
                        users.id AS user_id,
                        users.merchant_id,
                        users.name,
                        users.email,
                        users.password,
                        users.status AS user_status,
                        users.locked_until,
                        merchants.business_name,
                        merchants.merchant_code,
                        merchants.status AS merchant_status
                    FROM users
                    INNER JOIN merchants ON merchants.id = users.merchant_id
                    WHERE users.email = :email
                    LIMIT 1
                    '
        );

        $statement->execute([
            'email' => trim($credentials['email']),
        ]);

        $user = $statement->fetch(\PDO::FETCH_ASSOC);

        if (!$user) {
            throw new \DomainException('Invalid credentials', 401);
        }

        if ($user['locked_until'] !== null && strtotime($user['locked_until']) > strtotime('now'))
        {
            throw new \DomainException('Too many failed login attempts. Please try again later.', 401);
        } elseif ($user['locked_until'] !== null && strtotime($user['locked_until']) <= strtotime('now'))
        {
            $reset = $pdo->prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = :id');

            $reset->execute(['id' => $user['user_id']]);

            $user['failed_login_attempts'] = 0;
            $user['locked_until'] = null;
        }

        if (!password_verify($credentials['password'], $user['password']))
        {
            $maxAttempts = 5;

            $update = $pdo->prepare(
                'UPDATE users
                        SET
                            failed_login_attempts = failed_login_attempts + 1,
                            locked_until = CASE
                                    WHEN failed_login_attempts + 1 >= :max_attempts
                                    THEN DATE_ADD(NOW(), INTERVAL 15 MINUTE)
                                    ELSE NULL
                            END
                            WHERE id = :id'
            );

            $update->execute([
                'max_attempts' => $maxAttempts,
                'id' => $user['user_id'],
            ]);

            throw new \DomainException('Invalid credentials', 401);
        }

        if ( $user['user_status'] != 'active' || $user['merchant_status'] != 'active' )
        {
            throw new \DomainException('Your account is pending approval or is currently inactive.', 403);
        }

        session_regenerate_id(true);

        $_SESSION['user_id'] = (int) $user['user_id'];
        $_SESSION['merchant_id'] = (int) $user['merchant_id'];
        $_SESSION['authenticated'] = true;

        $rememberMe = filter_var($credentials['remember_me'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if ($rememberMe) {
            $this->rememberTokenService->issue((int) $user['user_id']);
        } else {
            $this->rememberTokenService->clear((int) $user['user_id']);
        }

        $update = $pdo->prepare(
            'UPDATE users
                    SET last_login_at = CURRENT_TIMESTAMP,
                        last_login_ip = :ip,
                        failed_login_attempts = 0,
                        locked_until = null
                    WHERE id = :id'
        );

        $update->execute([
            'ip' => $_SERVER['REMOTE_ADDR'] ?? null,
            'id' => $user['user_id'],
        ]);

        unset($user['password']);

        return [
            'user' => [
                'id' => (int) $user['user_id'],
                'name' => $user['name'],
                'email' => $user['email'],
            ],
            'merchant' => [
                'id' => (int) $user['merchant_id'],
                'name' => $user['business_name'],
                'code' => $user['merchant_code'],
            ]
        ];
    }

    public function logout(): void
    {
        $userId = !empty($_SESSION['user_id']) ? (int) $_SESSION['user_id'] : null;
        $this->rememberTokenService->clear($userId);

        if (session_status() === PHP_SESSION_ACTIVE) {
            $_SESSION = [];

            if (ini_get('session.use_cookies')) {
                $params = session_get_cookie_params();

                setcookie(session_name(), '', [
                    'expires' => time() - 3600,
                    'path' => $params['path'],
                    'domain' => $params['domain'],
                    'secure' => $params['secure'],
                    'httponly' => $params['httponly'],
                    'samesite' => $params['samesite'] ?? 'Lax',
                ]);
            }

            session_destroy();
        }
    }

    public function me(): ?array
    {
        if(
            empty($_SESSION['authenticated']) ||
            empty($_SESSION['user_id']) ||
            empty($_SESSION['merchant_id'])
        ) {
            return null;
        }

        $user = RequestContext::user();
        $merchant = RequestContext::merchant();

        return [
            'user' => $user,
            'merchant' => $merchant,
            'is_active' =>
                $user['status'] === 'active' &&
                $merchant['status'] === 'active'
        ];
    }
}