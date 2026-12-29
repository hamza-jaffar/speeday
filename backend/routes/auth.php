<?php

declare(strict_types=1);

use Http\Controllers\Authentication\LoginController;
use Http\Controllers\Authentication\RegisterController;
use Core\Router;

return static function (Router $router): void
{
    $router->post('/auth/register', [RegisterController::class, 'register']);
    $router->post('/auth/login', [LoginController::class, 'login']);
};