<?php

declare(strict_types=1);

namespace Service\Shopify;

use Database;
use DomainException;
use PDO;
use RuntimeException;
use Service\Shipment\ShipmentService;
use Throwable;
use Validators\Shipment\ShipmentValidator;

class ShopifyService
{
    private const CIPHER = 'aes-256-gcm';
    private const OAUTH_SESSION_KEY = 'shopify_oauth_state';

    private array $config;
    private ShipmentService $shipmentService;

    public function __construct(private Database $db, ?array $config = null)
    {
        $this->config = $config ?? (array) config('shopify', []);
        $this->shipmentService = new ShipmentService($db);
    }

    // -------------------------------------------------------------------------
    // Domain Validation & Encryption
    // -------------------------------------------------------------------------

    /**
     * Validate and normalize a Shopify store domain to `<shop>.myshopify.com`.
     */
    public function normalizeShopDomain(string $rawDomain): string
    {
        $domain = strtolower(trim($rawDomain));
        $domain = preg_replace('#^https?://#', '', $domain) ?? $domain;
        $domain = rtrim(explode('/', $domain, 2)[0], '/');

        if ($domain === '') {
            throw new DomainException('Shopify store domain is required.', 422);
        }

        // Allow entering just the subdomain (e.g. "my-store") or full domain
        if (!str_contains($domain, '.')) {
            $domain .= '.myshopify.com';
        }

        if (!preg_match('/^[a-z0-9][a-z0-9\-]{0,61}[a-z0-9]?\.myshopify\.com$/', $domain)) {
            throw new DomainException(
                'Please enter a valid Shopify store domain (e.g. your-store.myshopify.com).',
                422
            );
        }

        return $domain;
    }

    public function encryptToken(string $plaintext): string
    {
        $key = $this->resolveEncryptionKey();
        $iv = random_bytes(12);
        $tag = '';
        $ciphertext = openssl_encrypt($plaintext, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv, $tag);

        if ($ciphertext === false || $tag === '') {
            throw new RuntimeException('Failed to encrypt Shopify access token.');
        }

        return base64_encode($iv . $tag . $ciphertext);
    }

    public function decryptToken(string $encoded): string
    {
        $key = $this->resolveEncryptionKey();
        $decoded = base64_decode($encoded, true);
        if ($decoded === false || strlen($decoded) <= 28) {
            throw new RuntimeException('Invalid encrypted Shopify token payload.');
        }

        $iv = substr($decoded, 0, 12);
        $tag = substr($decoded, 12, 16);
        $ciphertext = substr($decoded, 28);

        $plaintext = openssl_decrypt($ciphertext, self::CIPHER, $key, OPENSSL_RAW_DATA, $iv, $tag);
        if ($plaintext === false) {
            throw new RuntimeException('Failed to decrypt Shopify access token.');
        }

        return $plaintext;
    }

    private function resolveEncryptionKey(): string
    {
        $raw = (string) ($this->config['encryption_key'] ?? '');
        if ($raw === '') {
            // Fallback strictly to SHA-256 of API secret if configured, never empty key
            $secret = (string) ($this->config['api_secret'] ?? '');
            if ($secret === '') {
                throw new RuntimeException('SHOPIFY_ENCRYPTION_KEY is not configured in .env.');
            }
            return hash('sha256', 'speeday-shopify:' . $secret, true);
        }

        if (str_starts_with($raw, 'base64:')) {
            $decoded = base64_decode(substr($raw, 7), true);
            if ($decoded === false || strlen($decoded) < 32) {
                throw new RuntimeException('SHOPIFY_ENCRYPTION_KEY must decode to at least 32 bytes.');
            }
            return substr($decoded, 0, 32);
        }

        return hash('sha256', $raw, true);
    }

    // -------------------------------------------------------------------------
    // Official OAuth Flow
    // -------------------------------------------------------------------------

    public function isConfigured(): bool
    {
        return trim((string) ($this->config['api_key'] ?? '')) !== ''
            && trim((string) ($this->config['api_secret'] ?? '')) !== '';
    }

    /**
     * Build the official Shopify OAuth authorization URL and persist CSRF state in session.
     */
    public function buildAuthorizationUrl(int $merchantId, string $rawDomain): string
    {
        if (!$this->isConfigured()) {
            throw new DomainException(
                'Shopify app credentials (SHOPIFY_API_KEY and SHOPIFY_API_SECRET) are not configured on the server.',
                503
            );
        }

        $shopDomain = $this->normalizeShopDomain($rawDomain);

        // Prevent initiating connection if another merchant already holds this store
        $existingOther = $this->db->fetchOne(
            "SELECT id FROM shopify_connections
             WHERE shop_domain = ? AND merchant_id != ? AND status = 'connected'
             LIMIT 1",
            [$shopDomain, $merchantId]
        );
        if ($existingOther !== null) {
            throw new DomainException(
                'This Shopify store is already connected to another SPEEDAY merchant account.',
                409
            );
        }

        // Prevent duplicate active connection for this merchant with a different store
        $existingSelf = $this->db->fetchOne(
            "SELECT id, shop_domain FROM shopify_connections
             WHERE merchant_id = ? AND status = 'connected'
             LIMIT 1",
            [$merchantId]
        );
        if ($existingSelf !== null) {
            throw new DomainException(
                "Your account is already connected to {$existingSelf['shop_domain']}. Disconnect it first before connecting another store.",
                409
            );
        }

        $state = bin2hex(random_bytes(24));
        $_SESSION[self::OAUTH_SESSION_KEY] = [
            'state' => $state,
            'shop' => $shopDomain,
            'merchant_id' => $merchantId,
            'created_at' => time(),
        ];

        $query = http_build_query([
            'client_id' => (string) $this->config['api_key'],
            'scope' => (string) ($this->config['scopes'] ?? 'read_orders'),
            'redirect_uri' => (string) $this->config['redirect_uri'],
            'state' => $state,
        ]);

        return "https://{$shopDomain}/admin/oauth/authorize?{$query}";
    }

    /**
     * Timing-safe verification of Shopify OAuth callback HMAC-SHA256 query parameter.
     */
    public function verifyOAuthHmac(array $queryParams): bool
    {
        $secret = (string) ($this->config['api_secret'] ?? '');
        $hmac = (string) ($queryParams['hmac'] ?? '');
        if ($secret === '' || $hmac === '') {
            return false;
        }

        $filtered = $queryParams;
        unset($filtered['hmac'], $filtered['signature']);
        ksort($filtered);

        $pairs = [];
        foreach ($filtered as $key => $value) {
            $pairs[] = rawurlencode((string) $key) . '=' . rawurlencode((string) $value);
        }
        $message = implode('&', $pairs);
        $computed = hash_hmac('sha256', $message, $secret);

        return hash_equals($computed, strtolower($hmac));
    }

    /**
     * Handle Shopify OAuth callback: validate state & HMAC, exchange code for token,
     * encrypt token, save connection, and register required webhooks.
     *
     * @throws Throwable
     */
    public function handleOAuthCallback(array $queryParams): array
    {
        $sessionData = $_SESSION[self::OAUTH_SESSION_KEY] ?? null;
        unset($_SESSION[self::OAUTH_SESSION_KEY]);

        if (!is_array($sessionData) || empty($sessionData['state']) || empty($sessionData['merchant_id'])) {
            throw new DomainException('OAuth session expired or invalid. Please initiate the connection again.', 400);
        }

        // State expiry check (10 minutes)
        if ((time() - (int) ($sessionData['created_at'] ?? 0)) > 600) {
            throw new DomainException('OAuth authorization session expired. Please try again.', 400);
        }

        $receivedState = (string) ($queryParams['state'] ?? '');
        if ($receivedState === '' || !hash_equals((string) $sessionData['state'], $receivedState)) {
            throw new DomainException('Invalid OAuth state parameter (CSRF check failed).', 403);
        }

        if (!$this->verifyOAuthHmac($queryParams)) {
            throw new DomainException('Invalid Shopify OAuth HMAC signature.', 403);
        }

        $shopDomain = $this->normalizeShopDomain((string) ($queryParams['shop'] ?? ''));
        if ($shopDomain !== (string) $sessionData['shop']) {
            throw new DomainException('Shop domain mismatch in OAuth callback.', 403);
        }

        $code = trim((string) ($queryParams['code'] ?? ''));
        if ($code === '') {
            throw new DomainException('Missing authorization code from Shopify.', 400);
        }

        $merchantId = (int) $sessionData['merchant_id'];
        $tokenData = $this->exchangeCodeForToken($shopDomain, $code);

        $encryptedToken = $this->encryptToken($tokenData['access_token']);
        $scopes = (string) ($tokenData['scope'] ?? $this->config['scopes'] ?? 'read_orders');

        $connection = $this->saveConnection($merchantId, $shopDomain, $encryptedToken, $scopes);

        // Best-effort webhook registration after saving the connection
        try {
            $this->registerWebhooks($shopDomain, $tokenData['access_token']);
        } catch (Throwable $e) {
            $this->db->execute(
                'UPDATE shopify_connections SET last_error = ? WHERE id = ?',
                [mb_substr('Webhook registration warning: ' . $e->getMessage(), 0, 500), (int) $connection['id']]
            );
        }

        return $this->getConnectionStatus($merchantId);
    }

    /**
     * Save or reconnect a Shopify connection while preventing cross-merchant takeover.
     *
     * @throws Throwable
     */
    public function saveConnection(
        int $merchantId,
        string $shopDomain,
        string $encryptedToken,
        string $scopes
    ): array {
        $shopDomain = $this->normalizeShopDomain($shopDomain);

        return $this->db->transaction(function (Database $db) use ($merchantId, $shopDomain, $encryptedToken, $scopes) {
            $existingByShop = $db->fetchOne(
                'SELECT * FROM shopify_connections WHERE shop_domain = ? FOR UPDATE',
                [$shopDomain]
            );

            if ($existingByShop !== null) {
                if ((int) $existingByShop['merchant_id'] !== $merchantId && (string) $existingByShop['status'] === 'connected') {
                    throw new DomainException(
                        'This Shopify store is already connected to another SPEEDAY merchant account.',
                        409
                    );
                }

                $db->execute(
                    "UPDATE shopify_connections
                     SET merchant_id = ?,
                         encrypted_access_token = ?,
                         granted_scopes = ?,
                         status = 'connected',
                         auto_sync_enabled = 1,
                         connected_at = NOW(),
                         disconnected_at = NULL,
                         last_error = NULL
                     WHERE id = ?",
                    [$merchantId, $encryptedToken, $scopes, (int) $existingByShop['id']]
                );

                return $db->fetchOne('SELECT * FROM shopify_connections WHERE id = ?', [(int) $existingByShop['id']]);
            }

            $id = (int) $db->insert(
                "INSERT INTO shopify_connections (
                    merchant_id, shop_domain, encrypted_access_token, granted_scopes,
                    status, auto_sync_enabled, connected_at
                ) VALUES (?, ?, ?, ?, 'connected', 1, NOW())",
                [$merchantId, $shopDomain, $encryptedToken, $scopes]
            );

            return $db->fetchOne('SELECT * FROM shopify_connections WHERE id = ?', [$id]);
        });
    }

    // -------------------------------------------------------------------------
    // Connection Status, Auto-Sync Toggle & Disconnect
    // -------------------------------------------------------------------------

    public function getConnectionStatus(int $merchantId): array
    {
        $row = $this->db->fetchOne(
            'SELECT
                id,
                merchant_id,
                shop_domain,
                granted_scopes,
                status,
                auto_sync_enabled,
                connected_at,
                disconnected_at,
                last_synced_at,
                last_error,
                created_at,
                updated_at
             FROM shopify_connections
             WHERE merchant_id = ?
             ORDER BY (CASE WHEN status = \'connected\' THEN 0 ELSE 1 END) ASC, updated_at DESC, id DESC
             LIMIT 1',
            [$merchantId]
        );

        $configured = $this->isConfigured();

        if ($row === null || (string) $row['status'] !== 'connected') {
            return [
                'connected' => false,
                'status' => 'disconnected',
                'is_configured' => $configured,
                'shop_domain' => $row['shop_domain'] ?? null,
                'granted_scopes' => $row['granted_scopes'] ?? null,
                'auto_sync_enabled' => false,
                'connected_at' => $row['connected_at'] ?? null,
                'disconnected_at' => $row['disconnected_at'] ?? null,
                'last_synced_at' => $row['last_synced_at'] ?? null,
                'last_error' => $row['last_error'] ?? null,
            ];
        }

        return [
            'connected' => true,
            'status' => 'connected',
            'is_configured' => $configured,
            'shop_domain' => (string) $row['shop_domain'],
            'granted_scopes' => $row['granted_scopes'],
            'auto_sync_enabled' => (bool) $row['auto_sync_enabled'],
            'connected_at' => $row['connected_at'],
            'disconnected_at' => $row['disconnected_at'],
            'last_synced_at' => $row['last_synced_at'],
            'last_error' => $row['last_error'],
        ];
    }

    public function setAutoSync(int $merchantId, bool $enabled): array
    {
        $conn = $this->db->fetchOne(
            "SELECT * FROM shopify_connections WHERE merchant_id = ? AND status = 'connected' LIMIT 1",
            [$merchantId]
        );

        if ($conn === null) {
            throw new DomainException('No active Shopify store connection found.', 404);
        }

        $this->db->execute(
            'UPDATE shopify_connections SET auto_sync_enabled = ? WHERE id = ? AND merchant_id = ?',
            [$enabled ? 1 : 0, (int) $conn['id'], $merchantId]
        );

        if ($enabled && !empty($conn['encrypted_access_token'])) {
            try {
                $token = $this->decryptToken((string) $conn['encrypted_access_token']);
                $this->registerWebhooks((string) $conn['shop_domain'], $token);
            } catch (Throwable $e) {
                $this->db->execute(
                    'UPDATE shopify_connections SET last_error = ? WHERE id = ?',
                    [mb_substr('Webhook sync warning: ' . $e->getMessage(), 0, 500), (int) $conn['id']]
                );
            }
        }

        return $this->getConnectionStatus($merchantId);
    }

    /**
     * Securely disconnect the store: attempt remote webhook removal, clear encrypted token,
     * mark disconnected, and preserve all historical shipments and order mappings.
     */
    public function disconnect(int $merchantId): array
    {
        $conn = $this->db->fetchOne(
            "SELECT * FROM shopify_connections WHERE merchant_id = ? AND status = 'connected' LIMIT 1",
            [$merchantId]
        );

        if ($conn === null) {
            throw new DomainException('No active Shopify store connection found.', 404);
        }

        $remoteError = null;
        if (!empty($conn['encrypted_access_token'])) {
            try {
                $token = $this->decryptToken((string) $conn['encrypted_access_token']);
                $this->unregisterWebhooks((string) $conn['shop_domain'], $token);
            } catch (Throwable $e) {
                $remoteError = 'Disconnected locally, but remote webhook cleanup failed: ' . $e->getMessage();
            }
        }

        $this->db->execute(
            "UPDATE shopify_connections
             SET status = 'disconnected',
                 auto_sync_enabled = 0,
                 encrypted_access_token = NULL,
                 disconnected_at = NOW(),
                 last_error = ?
             WHERE id = ? AND merchant_id = ?",
            [$remoteError !== null ? mb_substr($remoteError, 0, 500) : null, (int) $conn['id'], $merchantId]
        );

        return $this->getConnectionStatus($merchantId);
    }

    // -------------------------------------------------------------------------
    // Webhooks & Order Synchronization
    // -------------------------------------------------------------------------

    /**
     * Timing-safe verification of Shopify webhook HMAC header using the raw request body.
     */
    public function verifyWebhookHmac(string $rawBody, string $hmacHeader): bool
    {
        $secret = (string) ($this->config['api_secret'] ?? '');
        if ($secret === '' || trim($hmacHeader) === '') {
            return false;
        }

        $computed = base64_encode(hash_hmac('sha256', $rawBody, $secret, true));
        return hash_equals($computed, trim($hmacHeader));
    }

    /**
     * Process an incoming verified Shopify webhook event.
     *
     * @throws Throwable
     */
    public function handleWebhook(
        string $topic,
        string $rawShopDomain,
        string $rawBody,
        ?string $webhookId = null
    ): array {
        $shopDomain = $this->normalizeShopDomain($rawShopDomain);
        $topic = strtolower(trim($topic));

        $conn = $this->db->fetchOne(
            'SELECT * FROM shopify_connections WHERE shop_domain = ? LIMIT 1',
            [$shopDomain]
        );

        if ($conn === null) {
            return ['status' => 'ignored', 'reason' => 'Unknown shop domain.'];
        }

        if ($topic === 'app/uninstalled') {
            $this->db->execute(
                "UPDATE shopify_connections
                 SET status = 'disconnected',
                     auto_sync_enabled = 0,
                     encrypted_access_token = NULL,
                     disconnected_at = NOW(),
                     last_error = 'Store uninstalled the SPEEDAY app.'
                 WHERE id = ?",
                [(int) $conn['id']]
            );
            return ['status' => 'disconnected', 'shop' => $shopDomain];
        }

        if ((string) $conn['status'] !== 'connected') {
            return ['status' => 'ignored', 'reason' => 'Store is disconnected.'];
        }

        if (!(bool) $conn['auto_sync_enabled']) {
            return ['status' => 'ignored', 'reason' => 'Automatic synchronization is disabled.'];
        }

        $payload = json_decode($rawBody, true);
        if (!is_array($payload)) {
            return ['status' => 'ignored', 'reason' => 'Invalid JSON payload.'];
        }

        $payloadHash = hash('sha256', $rawBody);

        return match ($topic) {
            'orders/create' => $this->syncOrderCreate($conn, $payload, $webhookId, $payloadHash),
            'orders/updated' => $this->syncOrderUpdated($conn, $payload, $webhookId, $payloadHash),
            'orders/cancelled' => $this->syncOrderCancelled($conn, $payload, $webhookId, $payloadHash),
            default => ['status' => 'ignored', 'reason' => "Unsupported topic: {$topic}"],
        };
    }

    private function syncOrderCreate(array $conn, array $order, ?string $webhookId, string $payloadHash): array
    {
        $connectionId = (int) $conn['id'];
        $merchantId = (int) $conn['merchant_id'];
        $orderId = (string) ($order['id'] ?? '');
        $orderNumber = (string) ($order['name'] ?? $order['order_number'] ?? $orderId);

        if ($orderId === '') {
            return ['status' => 'failed', 'reason' => 'Missing Shopify order ID.'];
        }

        // Duplicate order protection
        $existing = $this->db->fetchOne(
            'SELECT * FROM shopify_order_mappings WHERE shopify_connection_id = ? AND shopify_order_id = ? LIMIT 1',
            [$connectionId, $orderId]
        );
        if ($existing !== null) {
            return ['status' => 'duplicate', 'order_id' => $orderId, 'shipment_id' => $existing['shipment_id']];
        }

        $paymentType = $this->detectPaymentType($order);

        try {
            $shipmentPayload = $this->mapOrderToShipment($merchantId, $order, $paymentType);
        } catch (DomainException $e) {
            $this->recordOrderMapping(
                $merchantId,
                $connectionId,
                $orderId,
                $orderNumber,
                null,
                'failed',
                $paymentType,
                $e->getMessage(),
                'orders/create',
                $webhookId,
                $payloadHash
            );
            return ['status' => 'failed', 'reason' => $e->getMessage()];
        }

        $errors = ShipmentValidator::validateCreate($shipmentPayload);
        if ($errors !== null) {
            $flatError = implode('; ', array_map(
                static fn(string $field, array $msgs): string => "{$field}: " . implode(', ', $msgs),
                array_keys($errors),
                array_values($errors)
            ));
            $this->recordOrderMapping(
                $merchantId,
                $connectionId,
                $orderId,
                $orderNumber,
                null,
                'failed',
                $paymentType,
                mb_substr($flatError, 0, 500),
                'orders/create',
                $webhookId,
                $payloadHash
            );
            return ['status' => 'failed', 'reason' => $flatError];
        }

        $userRow = $this->db->fetchOne(
            'SELECT id FROM users WHERE merchant_id = ? ORDER BY id ASC LIMIT 1',
            [$merchantId]
        );
        if ($userRow === null) {
            $msg = 'No active merchant user found to attribute shipment creation.';
            $this->recordOrderMapping($merchantId, $connectionId, $orderId, $orderNumber, null, 'failed', $paymentType, $msg, 'orders/create', $webhookId, $payloadHash);
            return ['status' => 'failed', 'reason' => $msg];
        }

        $shipment = $this->shipmentService->create($merchantId, (int) $userRow['id'], $shipmentPayload);

        $this->recordOrderMapping(
            $merchantId,
            $connectionId,
            $orderId,
            $orderNumber,
            (int) $shipment['id'],
            'synced',
            $paymentType,
            null,
            'orders/create',
            $webhookId,
            $payloadHash
        );

        $this->db->execute(
            'UPDATE shopify_connections SET last_synced_at = NOW(), last_error = NULL WHERE id = ?',
            [$connectionId]
        );

        return [
            'status' => 'synced',
            'order_id' => $orderId,
            'shipment_id' => (int) $shipment['id'],
            'tracking_number' => $shipment['tracking_number'],
        ];
    }

    private function syncOrderUpdated(array $conn, array $order, ?string $webhookId, string $payloadHash): array
    {
        $connectionId = (int) $conn['id'];
        $orderId = (string) ($order['id'] ?? '');
        if ($orderId === '') {
            return ['status' => 'ignored', 'reason' => 'Missing Shopify order ID.'];
        }

        $existing = $this->db->fetchOne(
            'SELECT * FROM shopify_order_mappings WHERE shopify_connection_id = ? AND shopify_order_id = ? LIMIT 1',
            [$connectionId, $orderId]
        );

        // Never blindly create a duplicate shipment on orders/updated
        if ($existing === null) {
            return ['status' => 'ignored', 'reason' => 'Order not yet mapped; skipping update webhook.'];
        }

        $this->db->execute(
            'UPDATE shopify_order_mappings
             SET last_webhook_topic = ?, last_webhook_id = ?, payload_hash = ?
             WHERE id = ?',
            ['orders/updated', $webhookId, $payloadHash, (int) $existing['id']]
        );

        return ['status' => 'updated_metadata', 'order_id' => $orderId];
    }

    private function syncOrderCancelled(array $conn, array $order, ?string $webhookId, string $payloadHash): array
    {
        $connectionId = (int) $conn['id'];
        $merchantId = (int) $conn['merchant_id'];
        $orderId = (string) ($order['id'] ?? '');
        if ($orderId === '') {
            return ['status' => 'ignored', 'reason' => 'Missing Shopify order ID.'];
        }

        $existing = $this->db->fetchOne(
            'SELECT * FROM shopify_order_mappings WHERE shopify_connection_id = ? AND shopify_order_id = ? LIMIT 1',
            [$connectionId, $orderId]
        );

        if ($existing === null || $existing['shipment_id'] === null) {
            return ['status' => 'ignored', 'reason' => 'No linked SPEEDAY shipment found.'];
        }

        try {
            $this->shipmentService->cancel(
                $merchantId,
                (int) $existing['shipment_id'],
                'Cancelled automatically from Shopify order event.'
            );
            $this->db->execute(
                "UPDATE shopify_order_mappings
                 SET sync_status = 'cancelled', last_webhook_topic = 'orders/cancelled', last_webhook_id = ?, payload_hash = ?, error_message = NULL
                 WHERE id = ?",
                [$webhookId, $payloadHash, (int) $existing['id']]
            );
            return ['status' => 'cancelled', 'shipment_id' => (int) $existing['shipment_id']];
        } catch (DomainException $e) {
            $this->db->execute(
                'UPDATE shopify_order_mappings
                 SET last_webhook_topic = ?, last_webhook_id = ?, payload_hash = ?, error_message = ?
                 WHERE id = ?',
                ['orders/cancelled', $webhookId, $payloadHash, mb_substr($e->getMessage(), 0, 500), (int) $existing['id']]
            );
            return ['status' => 'skipped', 'reason' => $e->getMessage()];
        }
    }

    /**
     * Determine real payment type from Shopify gateways / financial_status.
     * Never blindly treats every order as COD.
     */
    private function detectPaymentType(array $order): string
    {
        $gateways = array_map(
            static fn($g): string => strtolower(trim((string) $g)),
            is_array($order['payment_gateway_names'] ?? null) ? $order['payment_gateway_names'] : []
        );

        foreach ($gateways as $gw) {
            if (
                str_contains($gw, 'cod') ||
                str_contains($gw, 'cash on delivery') ||
                str_contains($gw, 'cash_on_delivery')
            ) {
                return 'cod';
            }
        }

        $financialStatus = strtolower(trim((string) ($order['financial_status'] ?? '')));
        if ($financialStatus === 'paid' || $financialStatus === 'authorized') {
            return 'prepaid';
        }

        // If pending without an explicit COD gateway, treat as prepaid to avoid over-collecting COD
        return 'prepaid';
    }

    private function mapOrderToShipment(int $merchantId, array $order, string $paymentType): array
    {
        $shipping = $order['shipping_address'] ?? null;
        if (!is_array($shipping)) {
            throw new DomainException('Shopify order is missing a shipping address.');
        }

        $merchant = $this->db->fetchOne(
            'SELECT business_name, business_phone, business_address, city FROM merchants WHERE id = ? LIMIT 1',
            [$merchantId]
        );
        if ($merchant === null) {
            throw new DomainException('Merchant profile not found.');
        }

        $defaultPickup = $this->db->fetchOne(
            'SELECT sender_name, sender_phone, pickup_address, pickup_city
             FROM merchant_pickup_addresses
             WHERE merchant_id = ?
             ORDER BY is_default DESC, id DESC
             LIMIT 1',
            [$merchantId]
        );

        $receiverName = trim((string) ($shipping['name'] ?? trim(($shipping['first_name'] ?? '') . ' ' . ($shipping['last_name'] ?? ''))));
        $receiverPhone = trim((string) ($shipping['phone'] ?? $order['phone'] ?? $order['customer']['phone'] ?? ''));
        $deliveryCity = trim((string) ($shipping['city'] ?? ''));
        $deliveryAddress = trim(implode(', ', array_filter([
            trim((string) ($shipping['address1'] ?? '')),
            trim((string) ($shipping['address2'] ?? '')),
            trim((string) ($shipping['province'] ?? '')),
            trim((string) ($shipping['zip'] ?? '')),
        ])));

        $lineItems = is_array($order['line_items'] ?? null) ? $order['line_items'] : [];
        $totalQty = 0;
        $totalGrams = 0.0;
        $descriptions = [];
        foreach ($lineItems as $item) {
            $qty = max(1, (int) ($item['quantity'] ?? 1));
            $totalQty += $qty;
            $totalGrams += ((float) ($item['grams'] ?? 0)) * $qty;
            if (!empty($item['title'])) {
                $descriptions[] = $item['title'];
            }
        }

        $weightKg = $totalGrams > 0 ? round($totalGrams / 1000, 2) : 0.50;
        $totalPrice = round((float) ($order['total_price'] ?? 0), 2);
        $orderRef = trim((string) ($order['name'] ?? $order['order_number'] ?? $order['id'] ?? ''));

        return [
            'order_reference' => $orderRef !== '' ? $orderRef : null,
            'sender_name' => (string) ($defaultPickup['sender_name'] ?? $merchant['business_name']),
            'sender_phone' => (string) ($defaultPickup['sender_phone'] ?? $merchant['business_phone']),
            'pickup_address' => (string) ($defaultPickup['pickup_address'] ?? $merchant['business_address']),
            'pickup_city' => (string) ($defaultPickup['pickup_city'] ?? ($merchant['city'] ?: 'Karachi')),
            'receiver_name' => $receiverName,
            'receiver_phone' => $receiverPhone,
            'delivery_address' => $deliveryAddress,
            'delivery_city' => $deliveryCity,
            'delivery_instructions' => !empty($order['note']) ? mb_substr(trim((string) $order['note']), 0, 500) : null,
            'parcel_description' => !empty($descriptions) ? mb_substr(implode(', ', $descriptions), 0, 255) : 'Shopify Order',
            'quantity' => max(1, $totalQty),
            'weight' => $weightKg,
            'payment_type' => $paymentType,
            'cod_amount' => $paymentType === 'cod' ? $totalPrice : 0.00,
            'status' => 'booked',
        ];
    }

    private function recordOrderMapping(
        int $merchantId,
        int $connectionId,
        string $orderId,
        string $orderNumber,
        ?int $shipmentId,
        string $syncStatus,
        string $paymentType,
        ?string $errorMessage,
        string $topic,
        ?string $webhookId,
        string $payloadHash
    ): void {
        $this->db->insert(
            'INSERT INTO shopify_order_mappings (
                merchant_id, shopify_connection_id, shopify_order_id, shopify_order_number,
                shipment_id, sync_status, payment_type, error_message,
                last_webhook_topic, last_webhook_id, payload_hash, synced_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())',
            [
                $merchantId,
                $connectionId,
                $orderId,
                $orderNumber,
                $shipmentId,
                $syncStatus,
                $paymentType,
                $errorMessage,
                $topic,
                $webhookId,
                $payloadHash,
            ]
        );
    }

    public function listOrderMappings(int $merchantId, array $filters = []): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(50, max(5, (int) ($filters['per_page'] ?? 10)));
        $offset = ($page - 1) * $perPage;

        $countRow = $this->db->fetchOne(
            'SELECT COUNT(*) AS cnt FROM shopify_order_mappings WHERE merchant_id = ?',
            [$merchantId]
        );
        $total = (int) ($countRow['cnt'] ?? 0);

        $stmt = $this->db->pdo()->prepare(
            'SELECT som.*, s.tracking_number, s.status AS shipment_status
             FROM shopify_order_mappings som
             LEFT JOIN shipments s ON s.id = som.shipment_id
             WHERE som.merchant_id = :merchant_id
             ORDER BY som.created_at DESC, som.id DESC
             LIMIT :limit OFFSET :offset'
        );
        $stmt->bindValue(':merchant_id', $merchantId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        return [
            'mappings' => $stmt->fetchAll(PDO::FETCH_ASSOC),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    // -------------------------------------------------------------------------
    // Shopify Admin HTTP Helpers
    // -------------------------------------------------------------------------

    private function exchangeCodeForToken(string $shopDomain, string $code): array
    {
        $url = "https://{$shopDomain}/admin/oauth/access_token";
        $payload = json_encode([
            'client_id' => (string) $this->config['api_key'],
            'client_secret' => (string) $this->config['api_secret'],
            'code' => $code,
        ]);

        $response = $this->httpRequest('POST', $url, ['Content-Type: application/json'], $payload ?: '{}');
        if ($response['status'] < 200 || $response['status'] >= 300 || empty($response['body']['access_token'])) {
            throw new RuntimeException('Failed to exchange Shopify authorization code for access token.');
        }

        return $response['body'];
    }

    private function registerWebhooks(string $shopDomain, string $accessToken): void
    {
        $apiVersion = (string) ($this->config['api_version'] ?? '2025-01');
        $webhookUrl = rtrim((string) ($this->config['webhook_base_url'] ?? ''), '/') . '/integrations/shopify/webhooks';
        $topics = (array) ($this->config['webhook_topics'] ?? ['orders/create', 'orders/updated', 'orders/cancelled', 'app/uninstalled']);

        foreach ($topics as $topic) {
            $this->httpRequest(
                'POST',
                "https://{$shopDomain}/admin/api/{$apiVersion}/webhooks.json",
                [
                    'Content-Type: application/json',
                    'X-Shopify-Access-Token: ' . $accessToken,
                ],
                json_encode([
                    'webhook' => [
                        'topic' => $topic,
                        'address' => $webhookUrl,
                        'format' => 'json',
                    ],
                ]) ?: '{}'
            );
        }
    }

    private function unregisterWebhooks(string $shopDomain, string $accessToken): void
    {
        $apiVersion = (string) ($this->config['api_version'] ?? '2025-01');
        $listRes = $this->httpRequest(
            'GET',
            "https://{$shopDomain}/admin/api/{$apiVersion}/webhooks.json",
            ['X-Shopify-Access-Token: ' . $accessToken]
        );

        $webhooks = $listRes['body']['webhooks'] ?? [];
        if (!is_array($webhooks)) {
            return;
        }

        foreach ($webhooks as $wh) {
            if (!empty($wh['id'])) {
                $this->httpRequest(
                    'DELETE',
                    "https://{$shopDomain}/admin/api/{$apiVersion}/webhooks/{$wh['id']}.json",
                    ['X-Shopify-Access-Token: ' . $accessToken]
                );
            }
        }
    }

    private function httpRequest(string $method, string $url, array $headers = [], ?string $body = null): array
    {
        $ch = curl_init($url);
        curl_setopt($ch, CURLOPT_CUSTOMREQUEST, $method);
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_TIMEOUT, max(5, (int) ($this->config['timeout'] ?? 15)));
        curl_setopt($ch, CURLOPT_HTTPHEADER, array_merge(['Accept: application/json'], $headers));
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }

        $raw = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $error = curl_error($ch);

        if ($raw === false) {
            throw new RuntimeException("Shopify HTTP error: {$error}");
        }

        return [
            'status' => $status,
            'body' => json_decode($raw, true) ?? [],
        ];
    }
}
