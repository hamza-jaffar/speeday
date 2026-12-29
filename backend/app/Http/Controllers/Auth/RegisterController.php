<?php

namespace Http\Controllers\Auth;

use Core\Request;
use Core\Response;
use JsonException;
use Service\Auth\RegistrationService;
use Validators\AuthValidator;

class RegisterController
{
    private AuthValidator $validator;
    private RegistrationService $registrationService;

    public function __construct(\Database $db)
    {
        $this->validator = new AuthValidator();
        $this->registrationService = new RegistrationService($db);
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