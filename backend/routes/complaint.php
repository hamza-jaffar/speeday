<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Complaint\ComplaintController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    $router->get('/complaints', [ComplaintController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/complaints/show', [ComplaintController::class, 'show'])->middleware(Authenticate::class);
    $router->post('/complaints', [ComplaintController::class, 'store'])->middleware(Authenticate::class);
    $router->post('/complaints/reply', [ComplaintController::class, 'reply'])->middleware(Authenticate::class);
    $router->get('/complaints/attachment', [ComplaintController::class, 'downloadAttachment'])->middleware(Authenticate::class);
};
