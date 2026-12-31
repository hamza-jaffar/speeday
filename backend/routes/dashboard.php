<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Dashboard\DashboardController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    $router->get('/dashboard', [DashboardController::class, 'index'])->middleware(Authenticate::class);
};
