-- UP
CREATE TABLE load_sheets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    created_by_user_id BIGINT UNSIGNED DEFAULT NULL,

    load_sheet_number VARCHAR(50) NOT NULL UNIQUE,

    total_shipments INT UNSIGNED NOT NULL DEFAULT 0,
    total_pieces INT UNSIGNED NOT NULL DEFAULT 0,
    total_weight DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    total_cod_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    destinations_summary TEXT DEFAULT NULL,

    currency CHAR(3) NOT NULL DEFAULT 'PKR',

    status ENUM(
        'draft',
        'generated',
        'handed_over',
        'cancelled'
    ) NOT NULL DEFAULT 'generated',

    rider_name VARCHAR(150) DEFAULT NULL,
    vehicle_number VARCHAR(50) DEFAULT NULL,
    notes VARCHAR(500) DEFAULT NULL,

    handed_over_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_load_sheets_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_load_sheets_user
        FOREIGN KEY (created_by_user_id) REFERENCES users(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    INDEX idx_load_sheets_merchant_status (merchant_id, status),
    INDEX idx_load_sheets_created_at (created_at)
);

-- DOWN
DROP TABLE IF EXISTS load_sheets;
