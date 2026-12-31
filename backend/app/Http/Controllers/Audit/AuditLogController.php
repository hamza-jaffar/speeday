<?php

declare(strict_types=1);

namespace Http\Controllers\Audit;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use Service\Audit\AuditLogService;

class AuditLogController
{
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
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
            'per_page' => Request::query('per_page', 20),
            'module' => Request::query('module'),
            'action' => Request::query('action'),
            'entity_type' => Request::query('entity_type'),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'search' => Request::query('search'),
        ];

        $result = $this->auditService->list((int) $merchant['id'], $filters);

        Response::success(
            data: $result,
            message: 'Audit logs retrieved successfully.'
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
            Response::error('Valid audit log ID is required.', 422);
        }

        $log = $this->auditService->getById((int) $merchant['id'], $id);
        if ($log === null) {
            Response::notFound('Audit log not found.');
        }

        Response::success(
            data: ['log' => $log],
            message: 'Audit log details retrieved successfully.'
        );
    }
}
