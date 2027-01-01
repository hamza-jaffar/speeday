<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\ApiKey\ApiKeyController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    // Merchant-facing API key management routes (session authenticated only)
    $router->get('/api-keys', [ApiKeyController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/api-keys/scopes', [ApiKeyController::class, 'scopes'])->middleware(Authenticate::class);
    $router->post('/api-keys', [ApiKeyController::class, 'store'])->middleware(Authenticate::class);
    $router->post('/api-keys/revoke', [ApiKeyController::class, 'revoke'])->middleware(Authenticate::class);
};
