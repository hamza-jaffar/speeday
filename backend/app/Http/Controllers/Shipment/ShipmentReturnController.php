<?php

declare(strict_types=1);

namespace Http\Controllers\Shipment;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Shipment\ShipmentReturnService;
use Service\Shipment\ShipmentService;
use Throwable;
use Validators\Shipment\ShipmentValidator;

class ShipmentReturnController
{
    private ShipmentReturnService $returnService;

    public function __construct(Database $db)
    {
        $this->returnService = new ShipmentReturnService($db, new ShipmentService($db));
    }

    public function index(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $returns = $this->returnService->list((int) $merchant['id']);

        Response::success(
            data: ['returns' => $returns],
            message: 'Return requests retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function store(): never
    {
        $user = RequestContext::user();
        $merchant = RequestContext::merchant();

        if ($user === null || $merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = ShipmentValidator::validateReturnRequest($data);

        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check the return request details.'
            );
        }

        try {
            $returnRecord = $this->returnService->create(
                (int) $merchant['id'],
                (int) $user['id'],
                $data
            );

            Response::success(
                data: ['return' => $returnRecord],
                message: 'Return request submitted successfully.',
                statusCode: 201
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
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
        $id = (int) ($data['id'] ?? Request::query('id', 0));
        if ($id <= 0) {
            Response::error('Valid return request ID is required.', 422);
        }

        try {
            $returnRecord = $this->returnService->cancel((int) $merchant['id'], $id);

            Response::success(
                data: ['return' => $returnRecord],
                message: 'Return request cancelled successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }
}
