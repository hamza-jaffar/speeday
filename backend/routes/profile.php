<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Profile\ProfileController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    $router->get('/profile', [ProfileController::class, 'show'])->middleware(Authenticate::class);
    $router->put('/profile', [ProfileController::class, 'updateProfile'])->middleware(Authenticate::class);
    $router->put('/profile/merchant', [ProfileController::class, 'updateMerchant'])->middleware(Authenticate::class);
    $router->put('/profile/password', [ProfileController::class, 'changePassword'])->middleware(Authenticate::class);

    // Pickup addresses
    $router->get('/profile/pickup-addresses', [ProfileController::class, 'listPickupAddresses'])->middleware(Authenticate::class);
    $router->post('/profile/pickup-addresses', [ProfileController::class, 'storePickupAddress'])->middleware(Authenticate::class);
    $router->put('/profile/pickup-addresses', [ProfileController::class, 'updatePickupAddress'])->middleware(Authenticate::class);
    $router->post('/profile/pickup-addresses/default', [ProfileController::class, 'setDefaultPickupAddress'])->middleware(Authenticate::class);
    $router->delete('/profile/pickup-addresses', [ProfileController::class, 'destroyPickupAddress'])->middleware(Authenticate::class);
};
