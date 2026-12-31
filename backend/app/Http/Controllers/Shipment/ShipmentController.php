<?php

declare(strict_types=1);

namespace Http\Controllers\Shipment;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Shipment\ShipmentService;
use Throwable;
use Validators\Shipment\ShipmentValidator;

class ShipmentController
{
    private ShipmentService $shipmentService;

    public function __construct(Database $db)
    {
        $this->shipmentService = new ShipmentService($db);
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
            'payment_type' => Request::query('payment_type'),
            'delivery_city' => Request::query('delivery_city'),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'search' => Request::query('search'),
        ];

        $result = $this->shipmentService->list((int) $merchant['id'], $filters);

        Response::success(
            data: $result,
            message: 'Shipments retrieved successfully.'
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
            Response::error('Valid shipment ID is required.', 422);
        }

        $detail = $this->shipmentService->getById((int) $merchant['id'], $id);
        if ($detail === null) {
            Response::notFound('Shipment not found.');
        }

        Response::success(
            data: $detail,
            message: 'Shipment details retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     */
    public function calculateCharges(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $charges = $this->shipmentService->calculateCharges($data);

        Response::success(
            data: ['charges' => $charges],
            message: 'Charges calculated successfully.'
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
        $errors = ShipmentValidator::validateCreate($data);

        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check the shipment details.'
            );
        }

        try {
            $shipment = $this->shipmentService->create(
                (int) $merchant['id'],
                (int) $user['id'],
                $data
            );

            Response::success(
                data: ['shipment' => $shipment],
                message: 'Shipment created successfully.',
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
    public function update(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? Request::query('id', 0));
        if ($id <= 0) {
            Response::error('Valid shipment ID is required.', 422);
        }

        $errors = ShipmentValidator::validateUpdate($data);
        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check the shipment details.'
            );
        }

        try {
            $shipment = $this->shipmentService->update(
                (int) $merchant['id'],
                $id,
                $data
            );

            Response::success(
                data: ['shipment' => $shipment],
                message: 'Shipment updated successfully.'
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
    public function book(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? Request::query('id', 0));
        if ($id <= 0) {
            Response::error('Valid shipment ID is required.', 422);
        }

        try {
            $shipment = $this->shipmentService->book((int) $merchant['id'], $id);

            Response::success(
                data: ['shipment' => $shipment],
                message: 'Shipment booked successfully.'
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
            Response::error('Valid shipment ID is required.', 422);
        }

        $reason = isset($data['reason']) ? (string) $data['reason'] : null;

        try {
            $shipment = $this->shipmentService->cancel((int) $merchant['id'], $id, $reason);

            Response::success(
                data: ['shipment' => $shipment],
                message: 'Shipment cancelled successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }

    /**
     * @throws Throwable
     */
    public function destroy(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = (int) Request::query('id', 0);
        if ($id <= 0) {
            Response::error('Valid shipment ID is required.', 422);
        }

        try {
            $this->shipmentService->delete((int) $merchant['id'], $id);

            Response::success(
                message: 'Shipment deleted successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }
}
