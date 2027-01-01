<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Report\ReportController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    $router->get('/reports/shipments', [ReportController::class, 'shipments'])->middleware(Authenticate::class);
    $router->get('/reports/delivery-performance', [ReportController::class, 'deliveryPerformance'])->middleware(Authenticate::class);
    $router->get('/reports/rto', [ReportController::class, 'rto'])->middleware(Authenticate::class);
    $router->get('/reports/cod', [ReportController::class, 'cod'])->middleware(Authenticate::class);
    $router->get('/reports/credit-invoices', [\Http\Controllers\Finance\CreditLedgerController::class, 'invoices'])->middleware(Authenticate::class);
    $router->get('/reports/export', [ReportController::class, 'exportCsv'])->middleware(Authenticate::class);
};
