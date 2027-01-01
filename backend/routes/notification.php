<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Notification\NotificationController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    $router->get('/notifications', [NotificationController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/notifications/unread-count', [NotificationController::class, 'unreadCount'])->middleware(Authenticate::class);
    $router->patch('/notifications/read', [NotificationController::class, 'markRead'])->middleware(Authenticate::class);
    $router->post('/notifications/read', [NotificationController::class, 'markRead'])->middleware(Authenticate::class);
    $router->patch('/notifications/read-all', [NotificationController::class, 'markAllRead'])->middleware(Authenticate::class);
    $router->post('/notifications/read-all', [NotificationController::class, 'markAllRead'])->middleware(Authenticate::class);
    $router->delete('/notifications', [NotificationController::class, 'destroy'])->middleware(Authenticate::class);
};
