<?php

declare(strict_types=1);

namespace Http\Controllers\ApiKey;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\ApiKey\ApiKeyService;
use Service\Audit\AuditLogService;
use Service\Notification\NotificationService;
use Throwable;
use Validators\ApiKeyValidator;

class ApiKeyController
{
    private ApiKeyService $apiKeyService;
    private AuditLogService $auditService;
    private NotificationService $notificationService;

    public function __construct(Database $db)
    {
        $this->apiKeyService = new ApiKeyService($db);
        $this->auditService = new AuditLogService($db);
        $this->notificationService = new NotificationService($db);
    }

    /**
     * List API keys for the authenticated merchant (paginated).
     * Never exposes key hashes or plaintext secrets.
     */
    public function index(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 20),
            'status' => Request::query('status'),
            'search' => Request::query('search'),
        ];

        $data = $this->apiKeyService->list((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'API keys retrieved successfully.'
        );
    }

    /**
     * Return supported permission scopes for API keys.
     */
    public function scopes(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        Response::success(
            data: ['scopes' => $this->apiKeyService->availableScopes()],
            message: 'Supported API key scopes retrieved successfully.'
        );
    }

    /**
     * Create a new named API key for the authenticated merchant.
     * Returns the full secret ONLY ONCE in this response.
     *
     * @throws JsonException
     * @throws Throwable
     */
    public function store(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $payload = Request::json();

        // Never accept merchant_id from request input.
        $validator = new ApiKeyValidator();
        $validated = $validator->validateCreate($payload);

        if ($validator->fails()) {
            Response::validation($validator->errors());
        }

        $created = $this->apiKeyService->create((int) $merchant['id'], $validated);
        $apiKey = $created['api_key'];

        // Audit log strictly excludes secret and hash.
        $this->auditService->log(
            action: 'api_key_created',
            module: 'api_keys',
            description: "Created API key '{$apiKey['name']}' ({$apiKey['key_prefix']})",
            entityType: 'api_key',
            entityId: (int) $apiKey['id'],
            newValues: [
                'name' => $apiKey['name'],
                'key_prefix' => $apiKey['key_prefix'],
                'scopes' => $apiKey['scopes'],
                'expires_at' => $apiKey['expires_at'],
            ]
        );

        $this->notificationService->createSafe(
            merchantId: (int) $merchant['id'],
            type: 'integration.api_key_created',
            title: 'API Key Created',
            message: "API key '{$apiKey['name']}' ({$apiKey['key_prefix']}) has been created.",
            data: ['api_key_id' => (int) $apiKey['id'], 'name' => $apiKey['name'], 'key_prefix' => $apiKey['key_prefix']],
            actionUrl: '/settings/api-keys',
            dedupeKey: "api_key:{$apiKey['id']}:created"
        );

        Response::success(
            data: $created,
            message: 'API key created successfully. Copy the secret now; it will not be shown again.',
            statusCode: 201
        );
    }

    /**
     * Revoke an API key belonging to the authenticated merchant.
     * Preserves the database record for historical reference.
     *
     * @throws JsonException
     */
    public function revoke(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $payload = Request::json();
        $keyId = (int) ($payload['id'] ?? 0);

        if ($keyId <= 0) {
            Response::validation(['id' => ['Valid API key ID is required.']]);
        }

        try {
            $revoked = $this->apiKeyService->revoke((int) $merchant['id'], $keyId);

            $this->auditService->log(
                action: 'api_key_revoked',
                module: 'api_keys',
                description: "Revoked API key '{$revoked['name']}' ({$revoked['key_prefix']})",
                entityType: 'api_key',
                entityId: (int) $revoked['id'],
                oldValues: ['status' => 'active'],
                newValues: [
                    'status' => 'revoked',
                    'revoked_at' => $revoked['revoked_at'],
                ]
            );

            $this->notificationService->createSafe(
                merchantId: (int) $merchant['id'],
                type: 'integration.api_key_revoked',
                title: 'API Key Revoked',
                message: "API key '{$revoked['name']}' ({$revoked['key_prefix']}) has been revoked.",
                data: ['api_key_id' => (int) $revoked['id'], 'name' => $revoked['name'], 'key_prefix' => $revoked['key_prefix']],
                actionUrl: '/settings/api-keys',
                dedupeKey: "api_key:{$revoked['id']}:revoked"
            );

            Response::success(
                data: ['api_key' => $revoked],
                message: 'API key revoked successfully.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }
}
