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
}
