<?php

declare(strict_types=1);

use Http\Controllers\Auth\LoginController;
use Http\Controllers\Auth\PasswordResetController;
use Http\Controllers\Auth\RegisterController;
use Core\Router;
use Http\Middlewares\Authenticate;

return static function (Router $router): void
{
    $router->post('/auth/register', [RegisterController::class, 'register']);
    $router->post('/auth/login', [LoginController::class, 'login']);

    $router->post('/auth/forgot-password', [PasswordResetController::class, 'forgotPassword']);
    $router->post('/auth/verify-reset-token', [PasswordResetController::class, 'verifyToken']);
    $router->post('/auth/reset-password', [PasswordResetController::class, 'resetPassword']);

    $router->get('/auth/me', [LoginController::class, 'me'])->middleware(Authenticate::class);
    $router->post('/auth/logout', [LoginController::class, 'logout'])->middleware(Authenticate::class);
};