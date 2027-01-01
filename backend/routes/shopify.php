<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Shopify\ShopifyController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    // Merchant-facing authenticated endpoints
    $router->get('/integrations/shopify', [ShopifyController::class, 'status'])->middleware(Authenticate::class);
    $router->post('/integrations/shopify/connect', [ShopifyController::class, 'connect'])->middleware(Authenticate::class);
    $router->post('/integrations/shopify/auto-sync', [ShopifyController::class, 'toggleAutoSync'])->middleware(Authenticate::class);
    $router->post('/integrations/shopify/disconnect', [ShopifyController::class, 'disconnect'])->middleware(Authenticate::class);
    $router->get('/integrations/shopify/orders', [ShopifyController::class, 'mappings'])->middleware(Authenticate::class);

    // OAuth callback (state + HMAC validated in controller)
    $router->get('/integrations/shopify/callback', [ShopifyController::class, 'callback']);

    // Webhook receiver (authenticated strictly via X-Shopify-Hmac-Sha256 raw body signature)
    $router->post('/integrations/shopify/webhooks', [ShopifyController::class, 'webhook']);
};
