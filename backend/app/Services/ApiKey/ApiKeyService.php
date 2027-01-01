<?php

declare(strict_types=1);

namespace Service\ApiKey;

use Database;
use DomainException;
use PDO;
use RuntimeException;

class ApiKeyService
{
    public const KEY_PREFIX_TAG = 'spd_live_';
    public const RANDOM_BYTES_LENGTH = 24; // 48 hex chars = 192 bits of entropy
    public const STORED_PREFIX_LENGTH = 17; // strlen('spd_live_') (9) + 8 hex chars
    public const LAST_USED_THROTTLE_SECONDS = 60;

    public const ALLOWED_SCOPES = [
        'shipments:read' => [
            'key' => 'shipments:read',
            'label' => 'Read Shipments',
            'description' => 'View shipment details and lists for your merchant account.',
        ],
        'shipments:create' => [
            'key' => 'shipments:create',
            'label' => 'Create Shipments',
            'description' => 'Create and book new shipments via the API.',
        ],
        'shipments:cancel' => [
            'key' => 'shipments:cancel',
            'label' => 'Cancel Shipments',
            'description' => 'Cancel eligible shipments via the API.',
        ],
        'tracking:read' => [
            'key' => 'tracking:read',
            'label' => 'Read Tracking',
            'description' => 'Retrieve shipment tracking status and event history.',
        ],
    ];

    public function __construct(private Database $db) {}

    /**
     * Return supported scopes metadata for API clients and UI.
     */
    public function availableScopes(): array
    {
        return array_values(self::ALLOWED_SCOPES);
    }

    /**
     * List API keys owned strictly by the specified merchant (includes active, expired, revoked).
     * Never returns key_hash or full secret.
     */
    public function list(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        $where = ['merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['status'])) {
            $status = strtolower(trim((string) $filters['status']));
            if ($status === 'revoked') {
                $where[] = 'revoked_at IS NOT NULL';
            } elseif ($status === 'expired') {
                $where[] = 'revoked_at IS NULL AND expires_at IS NOT NULL AND expires_at <= NOW()';
            } elseif ($status === 'active') {
                $where[] = 'revoked_at IS NULL AND (expires_at IS NULL OR expires_at > NOW())';
            }
        }

        if (!empty($filters['search'])) {
            $search = '%' . trim((string) $filters['search']) . '%';
            $where[] = '(name LIKE :s_name OR key_prefix LIKE :s_prefix)';
            $params['s_name'] = $search;
            $params['s_prefix'] = $search;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM api_keys WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT id, merchant_id, name, key_prefix, scopes, last_used_at, expires_at, revoked_at, created_at, updated_at
                FROM api_keys
                WHERE {$whereSql}
                ORDER BY (revoked_at IS NOT NULL) ASC, created_at DESC, id DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $keys = array_map([$this, 'formatApiKey'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'api_keys' => $keys,
            'available_scopes' => $this->availableScopes(),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    /**
     * Create a new named API key for the authenticated merchant.
     * Returns the full secret ONCE in the `secret` field.
     */
    public function create(int $merchantId, array $validated): array
    {
        $name = $validated['name'];
        $scopes = array_values(array_unique($validated['scopes']));
        $expiresAt = $validated['expires_at'] ?? null;

        $generated = $this->generateUniqueKey();

        $id = (int) $this->db->insert(
            'INSERT INTO api_keys (
                merchant_id, name, key_prefix, key_hash, scopes, expires_at
            ) VALUES (
                :merchant_id, :name, :key_prefix, :key_hash, :scopes, :expires_at
            )',
            [
                'merchant_id' => $merchantId,
                'name' => $name,
                'key_prefix' => $generated['prefix'],
                'key_hash' => $generated['hash'],
                'scopes' => json_encode($scopes, JSON_UNESCAPED_SLASHES),
                'expires_at' => $expiresAt,
            ]
        );

        $row = $this->db->fetchOne(
            'SELECT id, merchant_id, name, key_prefix, scopes, last_used_at, expires_at, revoked_at, created_at, updated_at
             FROM api_keys
             WHERE id = ? AND merchant_id = ?
             LIMIT 1',
            [$id, $merchantId]
        );

        if ($row === null) {
            throw new RuntimeException('Failed to retrieve newly created API key.');
        }

        return [
            'api_key' => $this->formatApiKey($row),
            'secret' => $generated['secret'],
        ];
    }

    /**
     * Revoke an API key owned by the specified merchant.
     * Preserves the record for historical reference.
     */
    public function revoke(int $merchantId, int $keyId): array
    {
        $row = $this->db->fetchOne(
            'SELECT id, merchant_id, name, key_prefix, scopes, last_used_at, expires_at, revoked_at, created_at, updated_at
             FROM api_keys
             WHERE id = ? AND merchant_id = ?
             LIMIT 1',
            [$keyId, $merchantId]
        );

        if ($row === null) {
            throw new DomainException('API key not found.', 404);
        }

        if ($row['revoked_at'] !== null) {
            throw new DomainException('This API key has already been revoked.', 409);
        }

        $affected = $this->db->execute(
            'UPDATE api_keys
             SET revoked_at = NOW()
             WHERE id = ? AND merchant_id = ? AND revoked_at IS NULL',
            [$keyId, $merchantId]
        );

        if ($affected === 0) {
            throw new DomainException('This API key has already been revoked.', 409);
        }

        $updated = $this->db->fetchOne(
            'SELECT id, merchant_id, name, key_prefix, scopes, last_used_at, expires_at, revoked_at, created_at, updated_at
             FROM api_keys
             WHERE id = ? AND merchant_id = ?
             LIMIT 1',
            [$keyId, $merchantId]
        );

        return $this->formatApiKey($updated ?? $row);
    }

    /**
     * Authenticate a raw Bearer token supplied by an external API client.
     * Returns ['merchant' => ..., 'api_key' => ...] on success, or null on failure.
     *
     * Does NOT throw on invalid credentials to avoid leaking internal details.
     */
    public function authenticateBearerToken(string $token): ?array
    {
        $expectedLength = strlen(self::KEY_PREFIX_TAG) + (self::RANDOM_BYTES_LENGTH * 2);

        if (
            strlen($token) !== $expectedLength ||
            !preg_match('/^spd_live_[0-9a-f]{48}$/', $token)
        ) {
            return null;
        }

        $prefix = substr($token, 0, self::STORED_PREFIX_LENGTH);

        $record = $this->db->fetchOne(
            'SELECT
                ak.id AS api_key_id,
                ak.merchant_id,
                ak.name AS api_key_name,
                ak.key_prefix,
                ak.key_hash,
                ak.scopes,
                ak.last_used_at,
                ak.expires_at,
                ak.revoked_at,
                m.business_name,
                m.merchant_code,
                m.status AS merchant_status
             FROM api_keys ak
             INNER JOIN merchants m ON m.id = ak.merchant_id
             WHERE ak.key_prefix = ?
             LIMIT 1',
            [$prefix]
        );

        if ($record === null) {
            return null;
        }

        // Constant-time hash comparison
        $computedHash = $this->hashSecret($token);
        if (!hash_equals((string) $record['key_hash'], $computedHash)) {
            return null;
        }

        // Reject revoked keys immediately
        if ($record['revoked_at'] !== null) {
            return null;
        }

        // Reject expired keys immediately
        if ($record['expires_at'] !== null) {
            $expiresTs = strtotime((string) $record['expires_at']);
            if ($expiresTs !== false && $expiresTs <= time()) {
                return null;
            }
        }

        // Ensure associated merchant account is active
        if (($record['merchant_status'] ?? '') !== 'active') {
            return null;
        }

        // Update last_used_at with throttling to avoid unnecessary writes on every request
        $this->touchLastUsed(
            (int) $record['api_key_id'],
            $record['last_used_at'] !== null ? (string) $record['last_used_at'] : null
        );

        $scopes = json_decode((string) $record['scopes'], true);
        if (!is_array($scopes)) {
            $scopes = [];
        }

        return [
            'merchant' => [
                'id' => (int) $record['merchant_id'],
                'business_name' => $record['business_name'],
                'merchant_code' => $record['merchant_code'],
                'status' => $record['merchant_status'],
            ],
            'api_key' => [
                'id' => (int) $record['api_key_id'],
                'merchant_id' => (int) $record['merchant_id'],
                'name' => $record['api_key_name'],
                'key_prefix' => $record['key_prefix'],
                'scopes' => array_values(array_filter($scopes, 'is_string')),
            ],
        ];
    }

    /**
     * Throttled last_used_at timestamp update.
     */
    public function touchLastUsed(int $keyId, ?string $currentLastUsedAt): void
    {
        if ($currentLastUsedAt !== null) {
            $lastUsedTs = strtotime($currentLastUsedAt);
            if ($lastUsedTs !== false && (time() - $lastUsedTs) < self::LAST_USED_THROTTLE_SECONDS) {
                return;
            }
        }

        $this->db->execute(
            'UPDATE api_keys SET last_used_at = NOW() WHERE id = ? AND revoked_at IS NULL',
            [$keyId]
        );
    }

    /**
     * Generate a cryptographically secure, unique API key, prefix, and SHA-256 hash.
     */
    public function generateUniqueKey(): array
    {
        $maxAttempts = 5;

        for ($attempt = 0; $attempt < $maxAttempts; $attempt++) {
            $randomHex = bin2hex(random_bytes(self::RANDOM_BYTES_LENGTH));
            $secret = self::KEY_PREFIX_TAG . $randomHex;
            $prefix = substr($secret, 0, self::STORED_PREFIX_LENGTH);

            $exists = $this->db->fetchOne(
                'SELECT id FROM api_keys WHERE key_prefix = ? LIMIT 1',
                [$prefix]
            );

            if ($exists === null) {
                return [
                    'secret' => $secret,
                    'prefix' => $prefix,
                    'hash' => $this->hashSecret($secret),
                ];
            }
        }

        throw new RuntimeException('Unable to generate a unique API key prefix. Please try again.');
    }

    /**
     * Hash a high-entropy API key secret using SHA-256.
     */
    public function hashSecret(string $secret): string
    {
        return hash('sha256', $secret);
    }

    /**
     * Format a database row for API output. Never includes key_hash or plaintext secret.
     */
    private function formatApiKey(array $row): array
    {
        $scopes = json_decode((string) $row['scopes'], true);
        if (!is_array($scopes)) {
            $scopes = [];
        }

        $status = 'active';
        if ($row['revoked_at'] !== null) {
            $status = 'revoked';
        } elseif ($row['expires_at'] !== null) {
            $expiresTs = strtotime((string) $row['expires_at']);
            if ($expiresTs !== false && $expiresTs <= time()) {
                $status = 'expired';
            }
        }

        $prefix = (string) $row['key_prefix'];

        return [
            'id' => (int) $row['id'],
            'name' => (string) $row['name'],
            'key_prefix' => $prefix,
            'masked_key' => $prefix . '••••••••••••••••',
            'scopes' => array_values(array_filter($scopes, 'is_string')),
            'status' => $status,
            'last_used_at' => $row['last_used_at'],
            'expires_at' => $row['expires_at'],
            'revoked_at' => $row['revoked_at'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }
}
