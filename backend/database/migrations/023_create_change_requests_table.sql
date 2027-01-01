-- UP
CREATE TABLE change_requests (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    requested_by_user_id BIGINT UNSIGNED DEFAULT NULL,
    target_bank_account_id BIGINT UNSIGNED DEFAULT NULL,

    request_reference VARCHAR(50) NOT NULL UNIQUE,

    request_type ENUM(
        'contact_change',
        'bank_account_change'
    ) NOT NULL,

    before_values JSON DEFAULT NULL,
    after_values JSON NOT NULL,

    reason VARCHAR(1000) NOT NULL,

    status ENUM(
        'pending',
        'approved',
        'rejected',
        'withdrawn'
    ) NOT NULL DEFAULT 'pending',

    admin_notes VARCHAR(1000) DEFAULT NULL,

    reviewed_at TIMESTAMP NULL DEFAULT NULL,
    withdrawn_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_change_requests_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_change_requests_user
        FOREIGN KEY (requested_by_user_id) REFERENCES users(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    CONSTRAINT fk_change_requests_bank
        FOREIGN KEY (target_bank_account_id) REFERENCES merchant_bank_accounts(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    INDEX idx_cr_merchant_status (merchant_id, status),
    INDEX idx_cr_merchant_type (merchant_id, request_type),
    INDEX idx_cr_created_at (created_at)
);

-- DOWN
DROP TABLE IF EXISTS change_requests;
