<?php

declare(strict_types=1);

namespace Http\Controllers\Shopify;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Audit\AuditLogService;
use Service\Notification\NotificationService;
use Service\Shopify\ShopifyService;
use Throwable;

class ShopifyController
{
    private ShopifyService $shopifyService;
    private AuditLogService $auditService;
    private NotificationService $notificationService;

    public function __construct(Database $db)
    {
        $this->shopifyService = new ShopifyService($db);
        $this->auditService = new AuditLogService($db);
        $this->notificationService = new NotificationService($db);
    }

    public function status(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = $this->shopifyService->getConnectionStatus((int) $merchant['id']);

        Response::success(
            data: $data,
            message: $data['connected']
                ? 'Shopify store is connected.'
                : 'No Shopify store is currently connected.'
        );
    }

    /**
     * @throws JsonException
     */
    public function connect(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $shopDomain = (string) ($data['shop_domain'] ?? '');

        try {
            $authUrl = $this->shopifyService->buildAuthorizationUrl((int) $merchant['id'], $shopDomain);

            Response::success(
                data: ['authorization_url' => $authUrl],
                message: 'Shopify authorization URL generated.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    /**
     * Official OAuth callback endpoint. Redirects back to the frontend page with status query params.
     */
    public function callback(): never
    {
        $frontendUrl = rtrim((string) config('app.frontend_url', 'http://localhost:5173'), '/');

        try {
            $status = $this->shopifyService->handleOAuthCallback(Request::query() ?? []);

            $this->auditService->log(
                action: 'shopify_connected',
                module: 'integrations',
                description: "Connected Shopify store {$status['shop_domain']}",
                entityType: 'shopify_connection',
                newValues: ['shop_domain' => $status['shop_domain']]
            );

            if (!empty($status['merchant_id'])) {
                $this->notificationService->createSafe(
                    merchantId: (int) $status['merchant_id'],
                    type: 'integration.shopify_connected',
                    title: 'Shopify Store Connected',
                    message: "Your Shopify store {$status['shop_domain']} has been connected successfully.",
                    data: ['shop_domain' => $status['shop_domain']],
                    actionUrl: '/integrations/shopify'
                );
            }

            header('Location: ' . $frontendUrl . '/integrations/shopify?connected=1');
            exit;
        } catch (Throwable $e) {
            $msg = urlencode($e->getMessage());
            header('Location: ' . $frontendUrl . '/integrations/shopify?error=' . $msg);
            exit;
        }
    }

    /**
     * @throws JsonException
     */
    public function toggleAutoSync(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $enabled = filter_var($data['enabled'] ?? false, FILTER_VALIDATE_BOOLEAN);

        try {
            $status = $this->shopifyService->setAutoSync((int) $merchant['id'], $enabled);

            $this->auditService->log(
                action: 'shopify_auto_sync_updated',
                module: 'integrations',
                description: ($enabled ? 'Enabled' : 'Disabled') . ' automatic Shopify order synchronization',
                entityType: 'shopify_connection',
                newValues: ['auto_sync_enabled' => $enabled]
            );

            Response::success(
                data: $status,
                message: $enabled
                    ? 'Automatic order synchronization enabled.'
                    : 'Automatic order synchronization disabled.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    public function disconnect(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        try {
            $status = $this->shopifyService->disconnect((int) $merchant['id']);

            $this->auditService->log(
                action: 'shopify_disconnected',
                module: 'integrations',
                description: "Disconnected Shopify store {$status['shop_domain']}",
                entityType: 'shopify_connection',
                newValues: ['status' => 'disconnected']
            );

            $this->notificationService->createSafe(
                merchantId: (int) $merchant['id'],
                type: 'integration.shopify_disconnected',
                title: 'Shopify Store Disconnected',
                message: "Your Shopify store {$status['shop_domain']} has been disconnected.",
                data: ['shop_domain' => $status['shop_domain']],
                actionUrl: '/integrations/shopify'
            );

            Response::success(
                data: $status,
                message: 'Shopify store disconnected successfully. Existing shipments are preserved.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    public function mappings(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = $this->shopifyService->listOrderMappings((int) $merchant['id'], [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 10),
        ]);

        Response::success(
            data: $data,
            message: 'Shopify order sync history retrieved.'
        );
    }

    /**
     * Public webhook endpoint authenticated strictly via Shopify HMAC signature.
     *
     * @throws Throwable
     */
    public function webhook(): never
    {
        $rawBody = file_get_contents('php://input') ?: '';
        $hmac = (string) (Request::header('X-Shopify-Hmac-Sha256') ?? '');
        $topic = (string) (Request::header('X-Shopify-Topic') ?? '');
        $shop = (string) (Request::header('X-Shopify-Shop-Domain') ?? '');
        $webhookId = Request::header('X-Shopify-Webhook-Id');

        if (!$this->shopifyService->verifyWebhookHmac($rawBody, $hmac)) {
            Response::unauthorized('Invalid Shopify webhook signature.');
        }

        if ($topic === '' || $shop === '') {
            Response::error('Missing required Shopify webhook headers.', 400);
        }

        $result = $this->shopifyService->handleWebhook($topic, $shop, $rawBody, $webhookId);

        Response::success(
            data: $result,
            message: 'Webhook processed.'
        );
    }
}
