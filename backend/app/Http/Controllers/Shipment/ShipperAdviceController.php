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
use Service\Shipment\ShipperAdviceService;
use Throwable;

class ShipperAdviceController
{
    private ShipperAdviceService $adviceService;
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
        $this->adviceService = new ShipperAdviceService($db);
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
            'tab' => Request::query('tab', 'pending'),
            'status' => Request::query('status'),
            'action_taken' => Request::query('action_taken'),
            'overdue_only' => Request::query('overdue_only'),
            'search' => Request::query('search'),
        ];

        $data = $this->adviceService->list((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'Shipper advice records retrieved successfully.'
        );
    }

    public function show(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = (int) Request::query('id', 0);
        if ($id <= 0) {
            Response::error('Valid advice ID is required.', 422);
        }

        $advice = $this->adviceService->getById((int) $merchant['id'], $id);
        if ($advice === null) {
            Response::notFound('Shipper advice request not found.');
        }

        Response::success(
            data: ['advice' => $advice],
            message: 'Shipper advice retrieved successfully.'
        );
    }

    /**
     * @throws Throwable
     */
    public function sync(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $result = $this->adviceService->syncFailedShipments((int) $merchant['id']);

        $this->auditService->log(
            action: 'shipper_advice_synced',
            module: 'shipments',
            description: "Synced {$result['synced_count']} failed delivery shipment(s) into shipper advice",
            entityType: 'shipper_advice',
            newValues: $result
        );

        Response::success(
            data: $result,
            message: $result['synced_count'] > 0
                ? "Loaded {$result['synced_count']} failed delivery shipment(s) needing advice."
                : 'All failed delivery shipments already have advice records.'
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function respond(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();

        try {
            $advice = $this->adviceService->respond((int) $merchant['id'], (int) $user['id'], $data);

            $actionLabel = $advice['action_taken'] === 'reattempt'
                ? 'shipper_advice_reattempt'
                : 'shipper_advice_rto';

            $this->auditService->log(
                action: $actionLabel,
                module: 'shipments',
                description: "Responded to advice {$advice['advice_reference']} for {$advice['tracking_number']} with {$advice['action_taken']}",
                entityType: 'shipper_advice',
                entityId: (int) $advice['id'],
                newValues: $advice
            );

            Response::success(
                data: ['advice' => $advice],
                message: $advice['action_taken'] === 'reattempt'
                    ? 'Reattempt instructions submitted successfully.'
                    : 'Return to Origin (RTO) request submitted successfully.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }
}
