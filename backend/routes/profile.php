<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Profile\ChangeRequestController;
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

    // Change requests (contact & bank account approval workflow)
    $router->get('/profile/change-requests', [ChangeRequestController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/profile/change-requests/show', [ChangeRequestController::class, 'show'])->middleware(Authenticate::class);
    $router->post('/profile/change-requests/contact', [ChangeRequestController::class, 'storeContact'])->middleware(Authenticate::class);
    $router->post('/profile/change-requests/bank', [ChangeRequestController::class, 'storeBank'])->middleware(Authenticate::class);
    $router->post('/profile/change-requests/withdraw', [ChangeRequestController::class, 'withdraw'])->middleware(Authenticate::class);

    // Printing preferences
    $router->get('/profile/print-preferences', [ProfileController::class, 'getPrintPreferences'])->middleware(Authenticate::class);
    $router->put('/profile/print-preferences', [ProfileController::class, 'updatePrintPreferences'])->middleware(Authenticate::class);
};
