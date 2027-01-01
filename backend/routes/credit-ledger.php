<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Finance\CreditLedgerController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    // Merchant-facing read-only Credit Ledger & Invoices endpoints
    $router->get('/finance/credit-ledger', [CreditLedgerController::class, 'entries'])->middleware(Authenticate::class);
    $router->get('/finance/credit-ledger/overview', [CreditLedgerController::class, 'overview'])->middleware(Authenticate::class);
    $router->get('/finance/credit-invoices', [CreditLedgerController::class, 'invoices'])->middleware(Authenticate::class);
    $router->get('/finance/credit-invoices/show', [CreditLedgerController::class, 'showInvoice'])->middleware(Authenticate::class);
};
