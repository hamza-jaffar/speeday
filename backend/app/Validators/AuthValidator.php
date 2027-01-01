<?php

namespace Validators;

use Core\Validator;

class AuthValidator
{
    public static function validateLogin(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->email($data, 'email')
            ->required($data, 'email')

            ->required($data, 'password')
            ->min($data, 'password', 8)
            ->max($data, 'password', 20);

        return $validator->fails()
            ? $validator->errors()
            : null;
    }

    public static function validateRegister(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'business_name')
            ->max($data, 'business_name', 150)

            ->required($data, 'business_email')
            ->email($data, 'business_email')
            ->max($data, 'business_email', 191)

            ->required($data, 'business_phone')
            ->max($data, 'business_phone', 30)

            ->required($data, 'business_address')
            ->max($data, 'business_address', 500)
            ->max($data, 'city', 100)

            ->required($data, 'name')
            ->max($data, 'name', 150)

            ->required($data, 'email')
            ->email($data, 'email')
            ->max($data, 'email', 191)

            ->required($data, 'password')
            ->min($data, 'password', 8)
            ->max($data, 'password', 72)
            ->confirmed($data, 'password');

        return $validator->fails()
            ? $validator->errors()
            : null;
    }

    public static function validateForgotPassword(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'email')
            ->email($data, 'email')
            ->max($data, 'email', 191);

        return $validator->fails()
            ? $validator->errors()
            : null;
    }

    public static function validateResetPassword(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'email')
            ->email($data, 'email')
            ->max($data, 'email', 191)

            ->required($data, 'token')
            ->min($data, 'token', 64)
            ->max($data, 'token', 64)

            ->required($data, 'password')
            ->min($data, 'password', 8)
            ->max($data, 'password', 72)
            ->confirmed($data, 'password');

        return $validator->fails()
            ? $validator->errors()
            : null;
    }
}