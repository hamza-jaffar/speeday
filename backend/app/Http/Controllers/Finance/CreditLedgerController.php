<?php

declare(strict_types=1);

namespace Http\Controllers\Finance;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use Service\Finance\CreditLedgerService;

/**
 * Merchant-facing READ-ONLY controller for Credit Ledger & Invoices.
 * Payment confirmation & invoice issuance are restricted to trusted backend operations.
 */
class CreditLedgerController
{
    private CreditLedgerService $creditService;

    public function __construct(Database $db)
    {
        $this->creditService = new CreditLedgerService($db);
    }

    public function overview(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        Response::success(
            data: $this->creditService->getSummary((int) $merchant['id']),
            message: 'Credit ledger summary retrieved successfully.'
        );
    }

    public function entries(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = $this->creditService->listEntries((int) $merchant['id'], [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 20),
            'entry_type' => Request::query('entry_type'),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'search' => Request::query('search'),
        ]);

        Response::success(
            data: $data,
            message: 'Credit ledger entries retrieved successfully.'
        );
    }

    public function invoices(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = $this->creditService->listInvoices((int) $merchant['id'], [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 15),
            'status' => Request::query('status'),
            'search' => Request::query('search'),
        ]);

        Response::success(
            data: $data,
            message: 'Credit invoices retrieved successfully.'
        );
    }

    public function showInvoice(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $ref = trim((string) (Request::query('number') ?? Request::query('id') ?? ''));
        if ($ref === '') {
            Response::error('Valid invoice number or ID is required.', 422);
        }

        $detail = $this->creditService->getInvoiceDetail((int) $merchant['id'], $ref);
        if ($detail === null) {
            Response::notFound('Credit invoice not found.');
        }

        Response::success(
            data: $detail,
            message: 'Credit invoice retrieved successfully.'
        );
    }
}
