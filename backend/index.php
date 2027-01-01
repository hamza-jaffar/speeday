<?php

declare(strict_types=1);

use Core\Request;
use Core\Router;

$bootstrap = require __DIR__ . '/config/bootstrap.php';

$db = $bootstrap['db'];

$router = new Router(
    fn(string $controllerClass) => new $controllerClass($db)
);

$authRoutes = require __DIR__ . '/routes/auth.php';
$authRoutes($router);

$profileRoutes = require __DIR__ . '/routes/profile.php';
$profileRoutes($router);

$shipmentRoutes = require __DIR__ . '/routes/shipment.php';
$shipmentRoutes($router);

$auditRoutes = require __DIR__ . '/routes/audit.php';
$auditRoutes($router);

$dashboardRoutes = require __DIR__ . '/routes/dashboard.php';
$dashboardRoutes($router);

$financeRoutes = require __DIR__ . '/routes/finance.php';
$financeRoutes($router);

$reportRoutes = require __DIR__ . '/routes/report.php';
$reportRoutes($router);

$shopifyRoutes = require __DIR__ . '/routes/shopify.php';
$shopifyRoutes($router);

$apiKeyRoutes = require __DIR__ . '/routes/api-key.php';
$apiKeyRoutes($router);

$notificationRoutes = require __DIR__ . '/routes/notification.php';
$notificationRoutes($router);

$creditLedgerRoutes = require __DIR__ . '/routes/credit-ledger.php';
$creditLedgerRoutes($router);

$complaintRoutes = require __DIR__ . '/routes/complaint.php';
$complaintRoutes($router);

$trackingRoutes = require __DIR__ . '/routes/tracking.php';
$trackingRoutes($router);

$path = Request::path();

$basePath = '/speeday/backend';

if ($path === $basePath) {
    $path = '/';
} elseif (str_starts_with($path, $basePath . '/')) {
    $path = substr($path, strlen($basePath));
}

$router->dispatch(
    Request::method(),
    $path
);