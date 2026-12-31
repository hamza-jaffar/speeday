-- UP
CREATE TABLE settlement_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    settlement_id BIGINT UNSIGNED NOT NULL,
    merchant_id BIGINT UNSIGNED NOT NULL,

    event_type VARCHAR(100) NOT NULL,
    description VARCHAR(500) NOT NULL,
    old_status VARCHAR(30) DEFAULT NULL,
    new_status VARCHAR(30) DEFAULT NULL,

    event_source ENUM(
        'system',
        'staff',
        'bank',
        'merchant'
    ) NOT NULL DEFAULT 'system',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_settlement_events_settlement
        FOREIGN KEY (settlement_id) REFERENCES settlements(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_settlement_events_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_settlement_events_settlement (settlement_id, created_at),
    INDEX idx_settlement_events_merchant (merchant_id)
);

-- DOWN
DROP TABLE IF EXISTS settlement_events;