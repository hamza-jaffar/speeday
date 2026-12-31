<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Audit\AuditLogController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    $router->get('/audit-logs', [AuditLogController::class, 'index'])->middleware(Authenticate::class);
    $router->get('/audit-logs/show', [AuditLogController::class, 'show'])->middleware(Authenticate::class);
};
