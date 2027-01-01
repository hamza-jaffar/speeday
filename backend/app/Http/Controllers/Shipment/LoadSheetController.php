<?php

declare(strict_types=1);

namespace Http\Controllers\Shipment;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Audit\AuditLogService;
use Service\Shipment\LoadSheetService;
use Throwable;

class LoadSheetController
{
    private LoadSheetService $loadSheetService;
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
        $this->loadSheetService = new LoadSheetService($db);
        $this->auditService = new AuditLogService($db);
    }

    public function index(): never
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

        $data = $this->loadSheetService->list((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'Load sheets retrieved successfully.'
        );
    }

    public function unassigned(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'city' => Request::query('city'),
            'search' => Request::query('search'),
        ];

        $data = $this->loadSheetService->listUnassignedShipments((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'Unassigned shipments retrieved successfully.'
        );
    }

    public function show(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $number = trim((string) Request::query('number', ''));
        $id = (int) Request::query('id', 0);

        if ($number !== '') {
            $detail = $this->loadSheetService->getByNumber((int) $merchant['id'], $number);
        } elseif ($id > 0) {
            $detail = $this->loadSheetService->getById((int) $merchant['id'], $id);
        } else {
            Response::error('Valid load sheet number or ID is required.', 422);
        }

        if ($detail === null) {
            Response::notFound('Load sheet not found.');
        }

        Response::success(
            data: $detail,
            message: 'Load sheet retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function store(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();

        try {
            $detail = $this->loadSheetService->create((int) $merchant['id'], (int) $user['id'], $data);
            $ls = $detail['load_sheet'];

            $this->auditService->log(
                action: 'load_sheet_created',
                module: 'shipments',
                description: "Generated load sheet {$ls['load_sheet_number']} with {$ls['total_shipments']} shipment(s)",
                entityType: 'load_sheet',
                entityId: (int) $ls['id'],
                newValues: $ls
            );

            Response::success(
                data: $detail,
                message: 'Load sheet generated successfully.',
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
    public function cancel(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Valid load sheet ID is required.', 422);
        }

        try {
            $ls = $this->loadSheetService->cancel((int) $merchant['id'], $id);

            $this->auditService->log(
                action: 'load_sheet_cancelled',
                module: 'shipments',
                description: "Cancelled load sheet {$ls['load_sheet_number']} and released linked shipments",
                entityType: 'load_sheet',
                entityId: (int) $ls['id'],
                newValues: $ls
            );

            Response::success(
                data: ['load_sheet' => $ls],
                message: 'Load sheet cancelled and shipments released.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }
}
