<?php

namespace Http\Controllers\Auth;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use JsonException;
use Service\Audit\AuditLogService;
use Service\Auth\LoginService;
use Validators\AuthValidator;

class LoginController
{
    private AuthValidator $validator;
    private LoginService $loginService;
    private AuditLogService $auditService;

    public function __construct(\Database $db)
    {
        $this->validator = new AuthValidator();
        $this->loginService = new LoginService($db);
        $this->auditService = new AuditLogService($db);
    }

    /**
     * @throws JsonException
     */
    public function login(): never
    {
        $data = Request::json();

        $errors = $this->validator->validateLogin($data);

        if ($errors != null)
        {
            Response::validation(
                errors: $errors,
                message: 'Please check your input.',
            );
        }

        try {
            $result = $this->loginService->login($data);

            $this->auditService->log(
                action: 'login',
                module: 'auth',
                description: 'User logged in: ' . ($result['user']['email'] ?? ($data['email'] ?? '')),
                entityType: 'user',
                entityId: isset($result['user']['id']) ? (int) $result['user']['id'] : null,
                newValues: [
                    'email' => $result['user']['email'] ?? ($data['email'] ?? null),
                    'merchant_code' => $result['merchant']['code'] ?? null,
                ],
                merchantId: isset($result['merchant']['id']) ? (int) $result['merchant']['id'] : null,
                userId: isset($result['user']['id']) ? (int) $result['user']['id'] : null
            );

            Response::success(
                data: $result,
                message: 'Login successful'
            );


        } catch (\DomainException $exception) {
            $this->auditService->log(
                action: 'login_failed',
                module: 'auth',
                description: 'Failed login attempt for ' . ($data['email'] ?? 'unknown') . ': ' . $exception->getMessage(),
                entityType: 'user',
                newValues: ['email' => $data['email'] ?? null, 'reason' => $exception->getMessage()]
            );

            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 401,
            );
        }

    }

    public function me(): ?array
    {
        $result = $this->loginService->me();

        if ($result === null) {
            Response::error(
                message: 'Unauthenticated.',
                statusCode: 401
            );
        }

        Response::success(
            data: $result,
            message: 'Authenticated user retrieved successfully.'
        );
    }

    public function logout(): never
    {
        $user = RequestContext::user();
        $merchant = RequestContext::merchant();

        $this->auditService->log(
            action: 'logout',
            module: 'auth',
            description: 'User logged out: ' . ($user['email'] ?? 'unknown'),
            entityType: 'user',
            entityId: isset($user['id']) ? (int) $user['id'] : null,
            merchantId: isset($merchant['id']) ? (int) $merchant['id'] : null,
            userId: isset($user['id']) ? (int) $user['id'] : null
        );

        $this->loginService->logout();

        Response::success(
            data: null,
            message: 'Logout successful.'
        );
    }

}