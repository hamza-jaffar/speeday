<?php

declare(strict_types=1);

namespace Validators;

use Core\Validator;

class ProfileValidator
{
    public static function validateProfile(array $data): ?array
    {
        $validator = new Validator();

        $validator
            ->required($data, 'name')
            ->max($data, 'name', 150)

            ->required($data, 'email')
            ->email($data, 'email')
            ->max($data, 'email', 191);

        return $validator->fails()
            ? $validator->errors()
            : null;
    }

    public static function validateMerchant(array $data): ?array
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

            ->required($data, 'country')
            ->max($data, 'country', 100);

        return $validator->fails()
            ? $validator->errors()
            : null;
    }
}
