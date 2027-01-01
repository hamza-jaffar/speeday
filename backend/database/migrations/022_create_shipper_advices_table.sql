-- UP
CREATE TABLE shipper_advices (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    shipment_id BIGINT UNSIGNED NOT NULL,
    responded_by_user_id BIGINT UNSIGNED DEFAULT NULL,

    advice_reference VARCHAR(50) NOT NULL UNIQUE,

    failure_reason VARCHAR(500) NOT NULL,
    attempt_number SMALLINT UNSIGNED NOT NULL DEFAULT 1,

    status ENUM(
        'pending',
        'answered',
        'expired',
        'cancelled'
    ) NOT NULL DEFAULT 'pending',

    action_taken ENUM(
        'reattempt',
        'return_to_origin'
    ) DEFAULT NULL,

    corrected_phone VARCHAR(30) DEFAULT NULL,
    corrected_address TEXT DEFAULT NULL,
    preferred_delivery_date DATE DEFAULT NULL,
    rider_instructions VARCHAR(500) DEFAULT NULL,
    merchant_remarks VARCHAR(500) DEFAULT NULL,

    due_at TIMESTAMP NULL DEFAULT NULL,
    responded_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_shipper_advices_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_shipper_advices_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_shipper_advices_user
        FOREIGN KEY (responded_by_user_id) REFERENCES users(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    INDEX idx_sa_merchant_status (merchant_id, status),
    INDEX idx_sa_shipment (shipment_id),
    INDEX idx_sa_due_at (due_at)
);

-- DOWN
DROP TABLE IF EXISTS shipper_advices;
