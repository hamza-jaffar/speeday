<?php

declare(strict_types=1);

use Core\Router;
use Http\Controllers\Finance\FinanceController;
use Http\Middlewares\Authenticate;

return static function (Router $router): void {
    // Overview
    $router->get('/finance/overview', [FinanceController::class, 'overview'])->middleware(Authenticate::class);

    // Bank accounts
    $router->get('/finance/bank-accounts', [FinanceController::class, 'listBankAccounts'])->middleware(Authenticate::class);
    $router->post('/finance/bank-accounts', [FinanceController::class, 'storeBankAccount'])->middleware(Authenticate::class);
    $router->put('/finance/bank-accounts', [FinanceController::class, 'updateBankAccount'])->middleware(Authenticate::class);
    $router->post('/finance/bank-accounts/default', [FinanceController::class, 'setDefaultBankAccount'])->middleware(Authenticate::class);
    $router->delete('/finance/bank-accounts', [FinanceController::class, 'destroyBankAccount'])->middleware(Authenticate::class);

    // COD collections
    $router->get('/finance/cod-collections', [FinanceController::class, 'listCodCollections'])->middleware(Authenticate::class);
    $router->get('/finance/cod-collections/show', [FinanceController::class, 'showCodCollection'])->middleware(Authenticate::class);
    $router->post('/finance/cod-collections/sync', [FinanceController::class, 'syncCodCollections'])->middleware(Authenticate::class);

    // Financial transactions / ledger
    $router->get('/finance/transactions', [FinanceController::class, 'listTransactions'])->middleware(Authenticate::class);
    $router->get('/finance/transactions/settleable', [FinanceController::class, 'listSettleableTransactions'])->middleware(Authenticate::class);

    // Settlements
    $router->get('/finance/settlements', [FinanceController::class, 'listSettlements'])->middleware(Authenticate::class);
    $router->get('/finance/settlements/preview', [FinanceController::class, 'previewSettlement'])->middleware(Authenticate::class);
    $router->get('/finance/settlements/show', [FinanceController::class, 'showSettlement'])->middleware(Authenticate::class);
    $router->post('/finance/settlements', [FinanceController::class, 'requestSettlement'])->middleware(Authenticate::class);
    $router->post('/finance/settlements/cancel', [FinanceController::class, 'cancelSettlement'])->middleware(Authenticate::class);
};
