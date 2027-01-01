<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Tracking\PublicTrackingController;

return static function (Router $router): void {
    // Intentionally public (rate-limited, privacy-safe DTOs only)
    $router->get('/track', [PublicTrackingController::class, 'lookup']);
};
