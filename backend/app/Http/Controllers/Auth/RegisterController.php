<?php

namespace Http\Controllers\Auth;

use Core\Request;
use Core\Response;
use JsonException;
use Service\Audit\AuditLogService;
use Service\Auth\RegistrationService;
use Validators\AuthValidator;

class RegisterController
{
    private AuthValidator $validator;
    private RegistrationService $registrationService;
    private AuditLogService $auditService;

    public function __construct(\Database $db)
    {
        $this->validator = new AuthValidator();
        $this->registrationService = new RegistrationService($db);
        $this->auditService = new AuditLogService($db);
    }

    /**
     * @throws JsonException
     */
    public function register(): never
    {
        $data = Request::json();

        $errors = $this->validator->validateRegister($data);

        if ($errors != null)
        {
            Response::validation(
                errors: $errors,
                message: 'Please fill in all fields correctly.',
            );
        }

        try {
            $result = $this->registrationService->register($data);

            $this->auditService->log(
                action: 'register',
                module: 'auth',
                description: 'New merchant registered: ' . ($result['business_name'] ?? ''),
                entityType: 'merchant',
                entityId: isset($result['merchantId']) ? (int) $result['merchantId'] : null,
                newValues: $result,
                merchantId: isset($result['merchantId']) ? (int) $result['merchantId'] : null,
                userId: isset($result['userId']) ? (int) $result['userId'] : null
            );

            Response::success(
                data: $result,
                message: 'Registration successful.',
                statusCode: 201
            );
        } catch (\DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: 409
            );
        }

    }
}