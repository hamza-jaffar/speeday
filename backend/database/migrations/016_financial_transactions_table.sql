-- UP
CREATE TABLE financial_transactions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,

    shipment_id BIGINT UNSIGNED DEFAULT NULL,
    cod_collection_id BIGINT UNSIGNED DEFAULT NULL,
    settlement_id BIGINT UNSIGNED DEFAULT NULL,

    transaction_reference VARCHAR(60) NOT NULL UNIQUE,

    transaction_type ENUM(
        'cod_collection',
        'shipping_charge',
        'other_charge',
        'adjustment',
        'refund',
        'reversal'
    ) NOT NULL,

    direction ENUM(
        'credit',
        'debit'
    ) NOT NULL,

    amount DECIMAL(14,2) NOT NULL,

    currency CHAR(3) NOT NULL DEFAULT 'PKR',

    status ENUM(
        'pending',
        'available',
        'settled',
        'reversed'
    ) NOT NULL DEFAULT 'pending',

    description VARCHAR(500) DEFAULT NULL,

    external_reference VARCHAR(150) DEFAULT NULL,

    transaction_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_financial_transactions_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_financial_transactions_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_financial_transactions_cod
        FOREIGN KEY (cod_collection_id) REFERENCES cod_collections(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_financial_transactions_settlement
        FOREIGN KEY (settlement_id) REFERENCES settlements(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_financial_merchant_date (merchant_id, transaction_date),
    INDEX idx_financial_merchant_status (merchant_id, status),
    INDEX idx_financial_merchant_type (merchant_id, transaction_type),
    INDEX idx_financial_shipment (shipment_id),
    INDEX idx_financial_settlement (settlement_id)
);

-- DOWN
DROP TABLE IF EXISTS financial_transactions;