<?php

namespace Http\Middlewares;

use Core\RequestContext;
use Core\Response;
use Service\Auth\RememberTokenService;

class Authenticate
{
    private RememberTokenService $rememberTokenService;

    public function __construct(private \Database $db)
    {
        $this->rememberTokenService = new RememberTokenService($db);
    }

    public function handle(): void
    {
        RequestContext::clear();

        // Check session authentication, or restore from remember-me cookie.
        if (
            empty($_SESSION['authenticated']) ||
            empty($_SESSION['user_id']) ||
            empty($_SESSION['merchant_id'])
        ) {
            $restored = $this->rememberTokenService->attemptSessionRestore();

            if ($restored !== null) {
                RequestContext::setAuthenticatedUser(
                    $restored['user'],
                    $restored['merchant']
                );
                return;
            }

            Response::error(
                message: 'Unauthenticated. Please log in.',
                statusCode: 401
            );
        }

        $pdo = $this->db->pdo();

        $statement = $pdo->prepare(
            'SELECT
                        users.id AS user_id,
                        users.name,
                        users.email,
                        users.status AS user_status,
                    
                        merchants.id AS merchant_id,
                        merchants.business_name,
                        merchants.merchant_code,
                        merchants.status AS merchant_status
                    
                    FROM users
                    INNER JOIN merchants ON merchants.id = users.merchant_id
                    WHERE users.id = :user_id
                    AND merchants.id = :merchant_id
                    LIMIT 1'
        );

        $statement->execute([
            'user_id' => $_SESSION['user_id'],
            'merchant_id' => $_SESSION['merchant_id']
        ]);

        $record = $statement->fetch(\PDO::FETCH_ASSOC);

        if (!$record) {
            $this->invalidateSession();

            Response::error(
                message: 'Invalid authentication session.',
                statusCode: 401
            );
        }

        if ($record['user_status'] !== 'active') {
            $this->invalidateSession((int) $record['user_id']);

            Response::error(
                message: 'Your user account is suspended or deactivated. Please contact support.',
                statusCode: 403
            );
        }

        if ($record['merchant_status'] !== 'active') {
            $this->invalidateSession((int) $record['user_id']);

            Response::error(
                message: 'Your merchant account is suspended or deactivated. Please contact support.',
                statusCode: 403
            );
        }

        $user = [
            'id' => (int) $record['user_id'],
            'name' => $record['name'],
            'email' => $record['email'],
            'status' => $record['user_status']
        ];

        $merchant = [
            'id' => (int) $record['merchant_id'],
            'business_name' => $record['business_name'],
            'merchant_code' => $record['merchant_code'],
            'status' => $record['merchant_status']
        ];

        // Store information for the current request.
        RequestContext::setAuthenticatedUser(
            $user,
            $merchant
        );
    }

    /**
     * Invalidate the current authenticated session and clear remember-me credentials.
     */
    private function invalidateSession(?int $userId = null): void
    {
        RequestContext::clear();
        $_SESSION = [];

        $this->rememberTokenService->clear($userId);

        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
            session_destroy();
        }
    }
}