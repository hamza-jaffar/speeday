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
            ->required($data, 'business_email')
            ->email($data, 'business_email')
            ->required($data, 'business_phone')
            ->required($data, 'business_address')
            ->required($data, 'name')
            ->required($data, 'email')
            ->email($data, 'email')
            ->required($data, 'password')
            ->min($data, 'password', 8)
            ->max($data, 'password', 72)
            ->confirmed($data, 'password');

        return $validator->fails()
            ? $validator->errors()
            : null;
    }
}