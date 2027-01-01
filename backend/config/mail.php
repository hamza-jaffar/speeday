<?php

declare(strict_types=1);

return [
    // 'smtp' sends over SMTP, 'log' writes emails to storage/logs/mail.log
    'mailer' => strtolower(trim((string) ($_ENV['MAIL_MAILER'] ?? 'smtp'))),

    'host' => trim((string) ($_ENV['MAIL_HOST'] ?? '')),
    'port' => (int) ($_ENV['MAIL_PORT'] ?? 587),
    'username' => trim((string) ($_ENV['MAIL_USERNAME'] ?? '')),
    'password' => (string) ($_ENV['MAIL_PASSWORD'] ?? ''),

    // 'tls' (STARTTLS, typically port 587), 'ssl' (implicit SSL, typically port 465), or 'none'
    'encryption' => strtolower(trim((string) ($_ENV['MAIL_ENCRYPTION'] ?? 'tls'))),
    'timeout' => (int) ($_ENV['MAIL_TIMEOUT'] ?? 15),

    'from' => [
        'address' => trim((string) ($_ENV['MAIL_FROM_ADDRESS'] ?? 'noreply@speeday.example')),
        'name' => trim((string) ($_ENV['MAIL_FROM_NAME'] ?? ($_ENV['APP_NAME'] ?? 'SPEEDAY Merchant Portal'))),
    ],
];
