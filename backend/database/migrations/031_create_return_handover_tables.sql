-- UP
CREATE TABLE return_handover_otps (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    return_id BIGINT UNSIGNED NOT NULL,
    merchant_id BIGINT UNSIGNED NOT NULL,

    otp_hash CHAR(64) NOT NULL,
    recipient_phone_masked VARCHAR(40) NOT NULL,
    delivery_channel VARCHAR(30) NOT NULL DEFAULT 'whatsapp',
    delivery_status VARCHAR(40) NOT NULL DEFAULT 'pending',
    provider_message_id VARCHAR(150) DEFAULT NULL,

    attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
    max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5,

    expires_at TIMESTAMP NOT NULL,
    last_sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    consumed_at TIMESTAMP NULL DEFAULT NULL,
    invalidated_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_return_otps_return
        FOREIGN KEY (return_id) REFERENCES shipment_returns(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_return_otps_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_return_otps_return (return_id, created_at),
    INDEX idx_return_otps_merchant (merchant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE return_handover_proofs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    return_id BIGINT UNSIGNED NOT NULL UNIQUE,
    merchant_id BIGINT UNSIGNED NOT NULL,
    otp_verification_id BIGINT UNSIGNED NOT NULL,

    receipt_number VARCHAR(60) NOT NULL UNIQUE,
    received_by VARCHAR(150) NOT NULL,
    recipient_contact_masked VARCHAR(40) NOT NULL,
    branch_location VARCHAR(150) NOT NULL,
    authorized_source VARCHAR(80) NOT NULL DEFAULT 'courier_branch',

    handover_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_return_proofs_return
        FOREIGN KEY (return_id) REFERENCES shipment_returns(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_return_proofs_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_return_proofs_otp
        FOREIGN KEY (otp_verification_id) REFERENCES return_handover_otps(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_return_proofs_merchant (merchant_id, handover_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DOWN
DROP TABLE IF EXISTS return_handover_proofs;
DROP TABLE IF EXISTS return_handover_otps;
