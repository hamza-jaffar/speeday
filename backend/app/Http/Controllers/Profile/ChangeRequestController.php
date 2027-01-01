<?php

declare(strict_types=1);

namespace Http\Controllers\Profile;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Audit\AuditLogService;
use Service\Profile\ChangeRequestService;
use Throwable;

class ChangeRequestController
{
    private ChangeRequestService $service;
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
        $this->service = new ChangeRequestService($db);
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
            'request_type' => Request::query('request_type'),
            'status' => Request::query('status'),
            'search' => Request::query('search'),
        ];

        $data = $this->service->list((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'Change requests retrieved successfully.'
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
            Response::error('Valid change request ID is required.', 422);
        }

        $request = $this->service->getById((int) $merchant['id'], $id);
        if ($request === null) {
            Response::notFound('Change request not found.');
        }

        Response::success(
            data: ['request' => $request],
            message: 'Change request retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function storeContact(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();

        try {
            $request = $this->service->createContactChangeRequest(
                (int) $merchant['id'],
                (int) $user['id'],
                $data
            );

            $this->auditService->log(
                action: 'change_request_created',
                module: 'profile',
                description: "Submitted contact change request {$request['request_reference']}",
                entityType: 'change_request',
                entityId: (int) $request['id'],
                oldValues: $request['before_values'],
                newValues: $request['after_values']
            );

            Response::success(
                data: ['request' => $request],
                message: 'Contact change request submitted for approval.',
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
    public function storeBank(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();

        try {
            $request = $this->service->createBankChangeRequest(
                (int) $merchant['id'],
                (int) $user['id'],
                $data
            );

            $this->auditService->log(
                action: 'change_request_created',
                module: 'profile',
                description: "Submitted bank account change request {$request['request_reference']}",
                entityType: 'change_request',
                entityId: (int) $request['id'],
                oldValues: $request['before_values'],
                newValues: $request['after_values']
            );

            Response::success(
                data: ['request' => $request],
                message: 'Bank account change request submitted for approval.',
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
    public function withdraw(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Valid change request ID is required.', 422);
        }

        try {
            $request = $this->service->withdraw((int) $merchant['id'], $id);

            $this->auditService->log(
                action: 'change_request_withdrawn',
                module: 'profile',
                description: "Withdrew change request {$request['request_reference']}",
                entityType: 'change_request',
                entityId: (int) $request['id'],
                newValues: ['status' => 'withdrawn']
            );

            Response::success(
                data: ['request' => $request],
                message: 'Change request withdrawn successfully.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }
}
