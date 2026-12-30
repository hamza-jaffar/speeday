<?php

declare(strict_types=1);

return [
    'name' => $_ENV['APP_NAME'] ?? 'SPEEDAY Merchant Portal',
    'environment' => $_ENV['APP_ENV'] ?? 'production',
    'debug' => filter_var($_ENV['APP_DEBUG'] ?? false, FILTER_VALIDATE_BOOLEAN),

    'url' => $_ENV['APP_URL'] ?? 'http://localhost',
    'frontend_url' => $_ENV['FRONTEND_URL'] ?? 'http://localhost:5173',
    'timezone' => $_ENV['APP_TIMEZONE'] ?? 'Asia/Karachi',

    'set_pending_status' => false,

    'session' => [
        'name' => 'SPEEDAY_MERCHANT_SESSION',
        'lifetime' => 3600,
        'secure' => filter_var(
            $_ENV['SESSION_SECURE'] ?? false,
            FILTER_VALIDATE_BOOLEAN
        ),
        'httponly' => true,
        'samesite' => 'Lax',
    ],

    'remember_me' => [
        'cookie_name' => 'SPEEDAY_REMEMBER_TOKEN',
        'lifetime' => 60 * 60 * 24 * 30,
    ],
];