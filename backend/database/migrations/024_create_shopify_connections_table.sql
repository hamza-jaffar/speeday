-- UP
CREATE TABLE shopify_connections (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    shop_domain VARCHAR(255) NOT NULL UNIQUE,

    encrypted_access_token TEXT DEFAULT NULL,
    granted_scopes VARCHAR(500) DEFAULT NULL,

    status ENUM(
        'connected',
        'disconnected'
    ) NOT NULL DEFAULT 'disconnected',

    auto_sync_enabled BOOLEAN NOT NULL DEFAULT TRUE,

    connected_at TIMESTAMP NULL DEFAULT NULL,
    disconnected_at TIMESTAMP NULL DEFAULT NULL,
    last_synced_at TIMESTAMP NULL DEFAULT NULL,
    last_error VARCHAR(500) DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_shopify_connections_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_shopify_merchant_status (merchant_id, status),
    INDEX idx_shopify_shop_status (shop_domain, status)
);

-- DOWN
DROP TABLE IF EXISTS shopify_connections;
