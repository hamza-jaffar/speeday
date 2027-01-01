-- UP
CREATE TABLE shopify_order_mappings (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    shopify_connection_id BIGINT UNSIGNED NOT NULL,

    shopify_order_id VARCHAR(64) NOT NULL,
    shopify_order_number VARCHAR(64) DEFAULT NULL,

    shipment_id BIGINT UNSIGNED DEFAULT NULL,

    sync_status ENUM(
        'synced',
        'skipped',
        'failed',
        'cancelled'
    ) NOT NULL DEFAULT 'synced',

    payment_type ENUM('cod', 'prepaid') DEFAULT NULL,
    error_message VARCHAR(500) DEFAULT NULL,

    last_webhook_topic VARCHAR(100) DEFAULT NULL,
    last_webhook_id VARCHAR(128) DEFAULT NULL,
    payload_hash CHAR(64) DEFAULT NULL,

    synced_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_som_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_som_connection
        FOREIGN KEY (shopify_connection_id) REFERENCES shopify_connections(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_som_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    UNIQUE KEY uq_som_connection_order (shopify_connection_id, shopify_order_id),
    INDEX idx_som_merchant_status (merchant_id, sync_status),
    INDEX idx_som_shipment (shipment_id)
);

-- DOWN
DROP TABLE IF EXISTS shopify_order_mappings;
