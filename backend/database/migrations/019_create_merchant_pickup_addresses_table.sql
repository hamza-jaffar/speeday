-- UP
CREATE TABLE merchant_pickup_addresses (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    merchant_id BIGINT UNSIGNED NOT NULL,

    label VARCHAR(100) NOT NULL,
    sender_name VARCHAR(150) NOT NULL,
    sender_phone VARCHAR(30) NOT NULL,
    pickup_city VARCHAR(100) NOT NULL,
    pickup_address TEXT NOT NULL,

    is_default TINYINT(1) NOT NULL DEFAULT 0,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_pickup_addresses_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    INDEX idx_pickup_addresses_merchant (merchant_id),
    INDEX idx_pickup_addresses_default (merchant_id, is_default)
);

-- DOWN
DROP TABLE IF EXISTS merchant_pickup_addresses;
