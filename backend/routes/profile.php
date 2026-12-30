<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Profile\ProfileController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    $router->get('/profile', [ProfileController::class, 'show'])->middleware(Authenticate::class);
    $router->put('/profile', [ProfileController::class, 'updateProfile'])->middleware(Authenticate::class);
    $router->put('/profile/merchant', [ProfileController::class, 'updateMerchant'])->middleware(Authenticate::class);
};
