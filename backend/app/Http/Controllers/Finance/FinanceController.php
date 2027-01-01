<?php

declare(strict_types=1);

namespace Http\Controllers\Finance;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Audit\AuditLogService;
use Service\Finance\FinanceService;
use Throwable;
use Validators\Finance\FinanceValidator;

class FinanceController
{
    private FinanceService $financeService;
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
        $this->financeService = new FinanceService($db);
        $this->auditService = new AuditLogService($db);
    }

    public function overview(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = $this->financeService->getOverview((int) $merchant['id']);

        Response::success(
            data: $data,
            message: 'Finance overview retrieved successfully.'
        );
    }

    // -------------------------------------------------------------------------
    // Bank Accounts
    // -------------------------------------------------------------------------

    public function listBankAccounts(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $accounts = $this->financeService->listBankAccounts((int) $merchant['id']);

        Response::success(
            data: ['accounts' => $accounts],
            message: 'Bank accounts retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function storeBankAccount(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = FinanceValidator::validateBankAccount($data);
        if ($errors !== null) {
            Response::validation($errors, 'Please check the bank account details.');
        }

        $account = $this->financeService->createBankAccount((int) $merchant['id'], $data);

        $this->auditService->log(
            action: 'bank_account_created',
            module: 'finance',
            description: "Added bank account {$account['bank_name']} ({$account['account_number_masked']})",
            entityType: 'merchant_bank_account',
            entityId: (int) $account['id'],
            newValues: $account
        );

        Response::success(
            data: ['account' => $account],
            message: 'Bank account added successfully.',
            statusCode: 201
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function updateBankAccount(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? Request::query('id', 0));
        if ($id <= 0) {
            Response::error('Valid bank account ID is required.', 422);
        }

        $errors = FinanceValidator::validateBankAccount($data);
        if ($errors !== null) {
            Response::validation($errors, 'Please check the bank account details.');
        }

        try {
            $before = $this->financeService->getBankAccountById((int) $merchant['id'], $id);
            $account = $this->financeService->updateBankAccount((int) $merchant['id'], $id, $data);

            $this->auditService->log(
                action: 'bank_account_updated',
                module: 'finance',
                description: "Updated bank account {$account['bank_name']} ({$account['account_number_masked']})",
                entityType: 'merchant_bank_account',
                entityId: (int) $account['id'],
                oldValues: $before,
                newValues: $account
            );

            Response::success(
                data: ['account' => $account],
                message: 'Bank account updated successfully.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function setDefaultBankAccount(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Valid bank account ID is required.', 422);
        }

        try {
            $before = $this->financeService->getBankAccountById((int) $merchant['id'], $id);
            $account = $this->financeService->setDefaultBankAccount((int) $merchant['id'], $id);

            $this->auditService->log(
                action: 'bank_account_default_changed',
                module: 'finance',
                description: "Set {$account['bank_name']} ({$account['account_number_masked']}) as default payout account",
                entityType: 'merchant_bank_account',
                entityId: (int) $account['id'],
                oldValues: $before,
                newValues: $account
            );

            Response::success(
                data: ['account' => $account],
                message: 'Default bank account updated.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    public function destroyBankAccount(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = (int) Request::query('id', 0);
        if ($id <= 0) {
            Response::error('Valid bank account ID is required.', 422);
        }

        try {
            $result = $this->financeService->removeBankAccount((int) $merchant['id'], $id);
            $account = $result['account'];

            $this->auditService->log(
                action: $result['mode'] === 'deactivated' ? 'bank_account_deactivated' : 'bank_account_deleted',
                module: 'finance',
                description: ucfirst($result['mode']) . " bank account {$account['bank_name']} ({$account['account_number_masked']})",
                entityType: 'merchant_bank_account',
                entityId: (int) $account['id'],
                oldValues: $account
            );

            Response::success(
                data: $result,
                message: $result['mode'] === 'deactivated'
                    ? 'Bank account deactivated (linked to settlement history).'
                    : 'Bank account deleted successfully.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    // -------------------------------------------------------------------------
    // COD Collections
    // -------------------------------------------------------------------------

    public function listCodCollections(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 15),
            'status' => Request::query('status'),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'search' => Request::query('search'),
        ];

        $result = $this->financeService->listCodCollections((int) $merchant['id'], $filters);

        Response::success(
            data: $result,
            message: 'COD collections retrieved successfully.'
        );
    }

    public function showCodCollection(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = (int) Request::query('id', 0);
        if ($id <= 0) {
            Response::error('Valid COD collection ID is required.', 422);
        }

        $detail = $this->financeService->getCodCollectionById((int) $merchant['id'], $id);
        if ($detail === null) {
            Response::notFound('COD collection record not found.');
        }

        Response::success(
            data: $detail,
            message: 'COD collection details retrieved successfully.'
        );
    }

    /**
     * @throws Throwable
     */
    public function syncCodCollections(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $result = $this->financeService->syncCodCollectionsFromShipments((int) $merchant['id']);

        $this->auditService->log(
            action: 'cod_collections_synced',
            module: 'finance',
            description: "Initialized {$result['synced_count']} pending COD shipment(s) into COD collections",
            entityType: 'cod_collection',
            newValues: $result
        );

        Response::success(
            data: $result,
            message: $result['synced_count'] > 0
                ? "Initialized {$result['synced_count']} pending COD shipment(s). Collection confirmation requires courier verification."
                : 'All COD shipments are already tracked.'
        );
    }

    // -------------------------------------------------------------------------
    // Financial Transactions / Ledger
    // -------------------------------------------------------------------------

    public function listTransactions(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 20),
            'transaction_type' => Request::query('transaction_type'),
            'direction' => Request::query('direction'),
            'status' => Request::query('status'),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'search' => Request::query('search'),
        ];

        $result = $this->financeService->listTransactions((int) $merchant['id'], $filters);

        Response::success(
            data: $result,
            message: 'Financial transactions retrieved successfully.'
        );
    }

    public function listSettleableTransactions(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $items = $this->financeService->listSettleableTransactions((int) $merchant['id']);

        Response::success(
            data: ['transactions' => $items],
            message: 'Available transactions retrieved successfully.'
        );
    }

    public function previewSettlement(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'period_start' => Request::query('period_start'),
            'period_end' => Request::query('period_end'),
        ];

        $preview = $this->financeService->previewSettlement((int) $merchant['id'], $filters);

        Response::success(
            data: $preview,
            message: 'Settlement preview calculated successfully.'
        );
    }

    // -------------------------------------------------------------------------
    // Settlements
    // -------------------------------------------------------------------------

    public function listSettlements(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 15),
            'status' => Request::query('status'),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'search' => Request::query('search'),
        ];

        $result = $this->financeService->listSettlements((int) $merchant['id'], $filters);

        Response::success(
            data: $result,
            message: 'Settlements retrieved successfully.'
        );
    }

    public function showSettlement(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $reference = trim((string) Request::query('reference', ''));
        $id = (int) Request::query('id', 0);

        if ($reference !== '') {
            $detail = $this->financeService->getSettlementByReference((int) $merchant['id'], $reference);
        } elseif ($id > 0) {
            $detail = $this->financeService->getSettlementById((int) $merchant['id'], $id);
        } else {
            Response::error('Valid settlement reference or ID is required.', 422);
        }

        if ($detail === null) {
            Response::notFound('Settlement not found.');
        }

        Response::success(
            data: $detail,
            message: 'Settlement details retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function requestSettlement(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = FinanceValidator::validateSettlementRequest($data);
        if ($errors !== null) {
            Response::validation($errors, 'Please check the settlement request details.');
        }

        try {
            $detail = $this->financeService->requestSettlement((int) $merchant['id'], $data);
            $settlement = $detail['settlement'];

            $this->auditService->log(
                action: 'settlement_requested',
                module: 'finance',
                description: "Requested settlement {$settlement['settlement_reference']} for {$settlement['currency']} {$settlement['net_payable_amount']}",
                entityType: 'settlement',
                entityId: (int) $settlement['id'],
                newValues: $settlement
            );

            Response::success(
                data: $detail,
                message: 'Settlement request submitted successfully.',
                statusCode: 201
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function cancelSettlement(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = FinanceValidator::validateSettlementCancel($data);
        if ($errors !== null) {
            Response::validation($errors, 'Please check the cancellation details.');
        }

        $id = (int) $data['id'];
        $reason = isset($data['reason']) ? (string) $data['reason'] : null;

        try {
            $before = $this->financeService->getSettlementById((int) $merchant['id'], $id)['settlement'] ?? null;
            $settlement = $this->financeService->cancelSettlement((int) $merchant['id'], $id, $reason);

            $this->auditService->log(
                action: 'settlement_cancelled',
                module: 'finance',
                description: "Cancelled settlement {$settlement['settlement_reference']}" . ($reason ? " (Reason: {$reason})" : ''),
                entityType: 'settlement',
                entityId: (int) $settlement['id'],
                oldValues: $before,
                newValues: $settlement
            );

            Response::success(
                data: ['settlement' => $settlement],
                message: 'Settlement cancelled and transactions returned to available balance.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }
}
