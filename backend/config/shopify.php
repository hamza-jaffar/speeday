<?php

declare(strict_types=1);

$appUrl = rtrim((string) ($_ENV['APP_URL'] ?? 'http://localhost/speeday/backend'), '/');

return [
    'api_key' => trim((string) ($_ENV['SHOPIFY_API_KEY'] ?? '')),
    'api_secret' => trim((string) ($_ENV['SHOPIFY_API_SECRET'] ?? '')),
    'api_version' => trim((string) ($_ENV['SHOPIFY_API_VERSION'] ?? '2025-01')),

    // Minimum required scope for reading orders and receiving order webhooks
    'scopes' => trim((string) ($_ENV['SHOPIFY_SCOPES'] ?? 'read_orders')),

    'redirect_uri' => trim((string) ($_ENV['SHOPIFY_REDIRECT_URI'] ?? ($appUrl . '/integrations/shopify/callback'))),
    'webhook_base_url' => rtrim(trim((string) ($_ENV['SHOPIFY_WEBHOOK_BASE_URL'] ?? $appUrl)), '/'),

    // 32-byte key (raw or base64:...) for AES-256-GCM encryption of access tokens
    'encryption_key' => (string) ($_ENV['SHOPIFY_ENCRYPTION_KEY'] ?? ''),

    'webhook_topics' => [
        'orders/create',
        'orders/updated',
        'orders/cancelled',
        'app/uninstalled',
    ],

    'timeout' => (int) ($_ENV['SHOPIFY_TIMEOUT'] ?? 15),
];
