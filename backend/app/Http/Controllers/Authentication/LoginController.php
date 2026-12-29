<?php

namespace Http\Controllers\Authentication;

use Core\Request;
use Core\Response;
use JsonException;
use Validators\AuthValidator;

class LoginController
{
    private AuthValidator $validator;

    public function __construct()
    {
        $this->validator = new AuthValidator();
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

        Response::success(
            message: 'You have successfully logged in.',
        );

    }

}