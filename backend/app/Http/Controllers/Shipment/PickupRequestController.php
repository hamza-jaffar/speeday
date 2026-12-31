<?php

declare(strict_types=1);

namespace Http\Controllers\Shipment;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Shipment\PickupRequestService;
use Service\Shipment\ShipmentService;
use Throwable;
use Validators\Shipment\ShipmentValidator;

class PickupRequestController
{
    private PickupRequestService $pickupService;

    public function __construct(Database $db)
    {
        $this->pickupService = new PickupRequestService($db, new ShipmentService($db));
    }

    public function index(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $pickups = $this->pickupService->list((int) $merchant['id']);

        Response::success(
            data: ['pickups' => $pickups],
            message: 'Pickup requests retrieved successfully.'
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
        $errors = ShipmentValidator::validatePickupRequest($data);

        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check the pickup request details.'
            );
        }

        try {
            $pickup = $this->pickupService->create(
                (int) $merchant['id'],
                (int) $user['id'],
                $data
            );

            Response::success(
                data: ['pickup' => $pickup],
                message: 'Pickup request created successfully.',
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
            Response::error('Valid pickup request ID is required.', 422);
        }

        try {
            $pickup = $this->pickupService->cancel((int) $merchant['id'], $id);

            Response::success(
                data: ['pickup' => $pickup],
                message: 'Pickup request cancelled successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }
}
