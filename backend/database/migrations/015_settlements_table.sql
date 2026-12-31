-- UP
CREATE TABLE settlements (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    bank_account_id BIGINT UNSIGNED DEFAULT NULL,

    settlement_reference VARCHAR(60) NOT NULL UNIQUE,

    total_shipments INT UNSIGNED NOT NULL DEFAULT 0,

    gross_cod_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    shipping_charges DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    other_charges DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    adjustments DECIMAL(14,2) NOT NULL DEFAULT 0.00,

    net_payable_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,

    currency CHAR(3) NOT NULL DEFAULT 'PKR',

    status ENUM(
        'pending',
        'processing',
        'paid',
        'failed',
        'cancelled'
    ) NOT NULL DEFAULT 'pending',

    bank_name VARCHAR(150) DEFAULT NULL,
    account_title VARCHAR(150) DEFAULT NULL,
    account_number_masked VARCHAR(50) DEFAULT NULL,
    iban VARCHAR(34) DEFAULT NULL,

    payment_reference VARCHAR(150) DEFAULT NULL,
    failure_reason VARCHAR(500) DEFAULT NULL,

    period_start DATE DEFAULT NULL,
    period_end DATE DEFAULT NULL,

    requested_at TIMESTAMP NULL DEFAULT NULL,
    processed_at TIMESTAMP NULL DEFAULT NULL,
    paid_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_settlements_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_settlements_bank_account
        FOREIGN KEY (bank_account_id) REFERENCES merchant_bank_accounts(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_settlements_merchant_status (merchant_id, status),
    INDEX idx_settlements_created_at (created_at),
    INDEX idx_settlements_period (merchant_id, period_start, period_end)
);

-- DOWN
DROP TABLE IF EXISTS settlements;