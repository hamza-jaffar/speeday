<?php

namespace Http\Controllers\Authentication;

use Core\Request;
use Core\Response;
use JsonException;
use Validators\AuthValidator;

class RegisterController
{
    private AuthValidator $validator;

    public function __construct()
    {
        $this->validator = new AuthValidator();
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

        Response::success(
            'Registered successfully',
        );

    }
}