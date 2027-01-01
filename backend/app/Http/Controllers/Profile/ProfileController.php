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
use Service\Profile\ProfileService;
use Validators\ProfileValidator;

class ProfileController
{
    private ProfileValidator $validator;
    private ProfileService $profileService;
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
        $this->validator = new ProfileValidator();
        $this->profileService = new ProfileService($db);
        $this->auditService = new AuditLogService($db);
    }

    public function show(): never
    {
        $user = RequestContext::user();
        $merchant = RequestContext::merchant();

        if ($user === null || $merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $profile = $this->profileService->getProfile(
            (int) $user['id'],
            (int) $merchant['id']
        );

        if ($profile === null) {
            Response::notFound('Profile not found.');
        }

        Response::success(
            data: $profile,
            message: 'Profile retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     */
    public function updateProfile(): never
    {
        $user = RequestContext::user();

        if ($user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = $this->validator->validateProfile($data);

        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check your profile details.'
            );
        }

        try {
            $merchant = RequestContext::merchant();
            $before = $merchant !== null
                ? ($this->profileService->getProfile((int) $user['id'], (int) $merchant['id'])['user'] ?? null)
                : null;

            $updatedUser = $this->profileService->updateProfile(
                (int) $user['id'],
                $data
            );

            $this->auditService->log(
                action: 'profile_updated',
                module: 'profile',
                description: 'User profile updated: ' . $updatedUser['email'],
                entityType: 'user',
                entityId: (int) $updatedUser['id'],
                oldValues: $before,
                newValues: $updatedUser
            );

            Response::success(
                data: ['user' => $updatedUser],
                message: 'Profile updated successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 409
            );
        }
    }

    /**
     * @throws JsonException
     */
    public function updateMerchant(): never
    {
        $merchant = RequestContext::merchant();

        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = $this->validator->validateMerchant($data);

        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check your merchant details.'
            );
        }

        try {
            $user = RequestContext::user();
            $before = $user !== null
                ? ($this->profileService->getProfile((int) $user['id'], (int) $merchant['id'])['merchant'] ?? null)
                : null;

            $updatedMerchant = $this->profileService->updateMerchant(
                (int) $merchant['id'],
                $data
            );

            $this->auditService->log(
                action: 'merchant_updated',
                module: 'profile',
                description: 'Merchant profile updated: ' . $updatedMerchant['business_name'],
                entityType: 'merchant',
                entityId: (int) $updatedMerchant['id'],
                oldValues: $before,
                newValues: $updatedMerchant
            );

            Response::success(
                data: ['merchant' => $updatedMerchant],
                message: 'Merchant information updated successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 409
            );
        }
    }

    /**
     * @throws JsonException
     */
    public function changePassword(): never
    {
        $user = RequestContext::user();

        if ($user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = $this->validator->validatePasswordChange($data);

        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check your password details.'
            );
        }

        try {
            $this->profileService->changePassword(
                (int) $user['id'],
                (string) $data['current_password'],
                (string) $data['new_password']
            );

            $this->auditService->log(
                action: 'password_changed',
                module: 'profile',
                description: 'Account password changed for ' . $user['email'],
                entityType: 'user',
                entityId: (int) $user['id']
            );

            Response::success(
                message: 'Password changed successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }

    // -------------------------------------------------------------------------
    // Pickup Addresses
    // -------------------------------------------------------------------------

    public function listPickupAddresses(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $addresses = $this->profileService->listPickupAddresses((int) $merchant['id']);

        Response::success(
            data: ['addresses' => $addresses],
            message: 'Pickup addresses retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     * @throws \Throwable
     */
    public function storePickupAddress(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $errors = $this->validator->validatePickupAddress($data);
        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check the pickup address details.'
            );
        }

        $address = $this->profileService->createPickupAddress((int) $merchant['id'], $data);

        $this->auditService->log(
            action: 'pickup_address_created',
            module: 'profile',
            description: "Added pickup address: {$address['label']} ({$address['pickup_city']})",
            entityType: 'merchant_pickup_address',
            entityId: (int) $address['id'],
            newValues: $address
        );

        Response::success(
            data: ['address' => $address],
            message: 'Pickup address added successfully.',
            statusCode: 201
        );
    }

    /**
     * @throws JsonException
     * @throws \Throwable
     */
    public function updatePickupAddress(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? Request::query('id', 0));
        if ($id <= 0) {
            Response::error('Valid pickup address ID is required.', 422);
        }

        $errors = $this->validator->validatePickupAddress($data);
        if ($errors !== null) {
            Response::validation(
                errors: $errors,
                message: 'Please check the pickup address details.'
            );
        }

        try {
            $before = $this->profileService->getPickupAddressById((int) $merchant['id'], $id);
            $address = $this->profileService->updatePickupAddress((int) $merchant['id'], $id, $data);

            $this->auditService->log(
                action: 'pickup_address_updated',
                module: 'profile',
                description: "Updated pickup address: {$address['label']} ({$address['pickup_city']})",
                entityType: 'merchant_pickup_address',
                entityId: (int) $address['id'],
                oldValues: $before,
                newValues: $address
            );

            Response::success(
                data: ['address' => $address],
                message: 'Pickup address updated successfully.'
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
     * @throws \Throwable
     */
    public function setDefaultPickupAddress(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Valid pickup address ID is required.', 422);
        }

        try {
            $before = $this->profileService->getPickupAddressById((int) $merchant['id'], $id);
            $address = $this->profileService->setDefaultPickupAddress((int) $merchant['id'], $id);

            $this->auditService->log(
                action: 'pickup_address_default_changed',
                module: 'profile',
                description: "Set pickup address as default: {$address['label']}",
                entityType: 'merchant_pickup_address',
                entityId: (int) $address['id'],
                oldValues: $before,
                newValues: $address
            );

            Response::success(
                data: ['address' => $address],
                message: 'Default pickup address updated.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }

    /**
     * @throws \Throwable
     */
    public function destroyPickupAddress(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = (int) Request::query('id', 0);
        if ($id <= 0) {
            Response::error('Valid pickup address ID is required.', 422);
        }

        try {
            $deleted = $this->profileService->deletePickupAddress((int) $merchant['id'], $id);

            $this->auditService->log(
                action: 'pickup_address_deleted',
                module: 'profile',
                description: "Deleted pickup address: {$deleted['label']} ({$deleted['pickup_city']})",
                entityType: 'merchant_pickup_address',
                entityId: (int) $deleted['id'],
                oldValues: $deleted
            );

            Response::success(
                message: 'Pickup address deleted successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }

    // -------------------------------------------------------------------------
    // Printing Preferences
    // -------------------------------------------------------------------------

    public function getPrintPreferences(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $preferences = $this->profileService->getPrintPreferences((int) $merchant['id']);

        Response::success(
            data: ['preferences' => $preferences],
            message: 'Printing preferences retrieved successfully.'
        );
    }

    /**
     * @throws JsonException
     */
    public function updatePrintPreferences(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();

        try {
            $before = $this->profileService->getPrintPreferences((int) $merchant['id']);
            $preferences = $this->profileService->updatePrintPreferences((int) $merchant['id'], $data);

            $this->auditService->log(
                action: 'print_preferences_updated',
                module: 'settings',
                description: "Updated AWB printing preferences ({$preferences['default_label_size']}, {$preferences['copies_per_parcel']} copy/copies)",
                entityType: 'merchant_print_preferences',
                entityId: (int) $merchant['id'],
                oldValues: $before,
                newValues: $preferences
            );

            Response::success(
                data: ['preferences' => $preferences],
                message: 'Printing preferences saved successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }
}
