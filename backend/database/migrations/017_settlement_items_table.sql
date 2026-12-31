-- UP
CREATE TABLE settlement_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    settlement_id BIGINT UNSIGNED NOT NULL,
    financial_transaction_id BIGINT UNSIGNED NOT NULL UNIQUE,
    amount DECIMAL(14,2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_settlement_items_settlement
        FOREIGN KEY (settlement_id) REFERENCES settlements(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_settlement_items_transaction
        FOREIGN KEY (financial_transaction_id)
            REFERENCES financial_transactions(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_settlement_items_settlement (settlement_id)
);

-- DOWN
DROP TABLE IF EXISTS settlement_items;