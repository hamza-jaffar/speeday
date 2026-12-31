-- UP
CREATE TABLE cod_collections (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    shipment_id BIGINT UNSIGNED NOT NULL UNIQUE,

    expected_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    collected_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,

    status ENUM(
        'pending',
        'collected',
        'partially_collected',
        'failed',
        'reversed'
    ) NOT NULL DEFAULT 'pending',

    courier_reference VARCHAR(100) DEFAULT NULL,

    collected_at TIMESTAMP NULL DEFAULT NULL,
    verified_at TIMESTAMP NULL DEFAULT NULL,

    remarks VARCHAR(500) DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_cod_collections_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_cod_collections_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_cod_merchant_status (merchant_id, status),
    INDEX idx_cod_collected_at (collected_at),
    INDEX idx_cod_courier_reference (courier_reference)
);

-- DOWN
DROP TABLE IF EXISTS cod_collections;