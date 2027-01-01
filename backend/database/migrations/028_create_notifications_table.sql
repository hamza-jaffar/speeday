-- UP
CREATE TABLE notifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NULL DEFAULT NULL,

    type VARCHAR(80) NOT NULL,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,

    data JSON NULL DEFAULT NULL,
    action_url VARCHAR(255) NULL DEFAULT NULL,
    dedupe_key VARCHAR(191) NULL DEFAULT NULL,

    read_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_notifications_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_notifications_user
        FOREIGN KEY (user_id) REFERENCES users(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    CONSTRAINT uq_notifications_merchant_dedupe
        UNIQUE (merchant_id, dedupe_key),

    INDEX idx_notifications_merchant_read_created (merchant_id, read_at, created_at),
    INDEX idx_notifications_merchant_user_read (merchant_id, user_id, read_at),
    INDEX idx_notifications_merchant_type (merchant_id, type),
    INDEX idx_notifications_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DOWN
DROP TABLE IF EXISTS notifications;
