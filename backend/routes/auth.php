<?php

declare(strict_types=1);

use Http\Controllers\AuthController;
use Core\Router;

return static function (Router $router): void
{
    $router->post('/auth/login', [AuthController::class, 'login']);
};