<?php

namespace Http\Controllers\Auth;

use Core\Request;
use Core\Response;
use JsonException;
use Service\Auth\LoginService;
use Validators\AuthValidator;

class LoginController
{
    private AuthValidator $validator;
    private LoginService $loginService;

    public function __construct(\Database $db)
    {
        $this->validator = new AuthValidator();
        $this->loginService = new LoginService($db);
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

            Response::success(
                data: $result,
                message: 'Login successful'
            );


        } catch (\DomainException $exception) {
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
        if (session_status() === PHP_SESSION_ACTIVE)
        {
            $_SESSION = [];

            if (ini_get('session.use_cookies'))
            {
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

        Response::success(
            data: null,
            message: 'Logout successful.'
        );
    }

}