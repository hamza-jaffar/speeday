-- UP
CREATE TABLE users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    merchant_id BIGINT UNSIGNED NOT NULL,

    name VARCHAR(150) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,

    status ENUM(
        'active',
        'suspended',
        'deactivated',
        'pending'
    ) NOT NULL DEFAULT 'pending',

    email_verified_at TIMESTAMP NULL DEFAULT NULL,

    last_login_at TIMESTAMP NULL DEFAULT NULL,
    last_login_ip VARCHAR(45) DEFAULT NULL,

    password_changed_at TIMESTAMP NULL DEFAULT NULL,
    remember_token VARCHAR(100) DEFAULT NULL,

    failed_login_attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    locked_until TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_users_merchant
                   FOREIGN KEY (merchant_id)
                   REFERENCES merchants(id)
                   ON UPDATE CASCADE
                   ON DELETE RESTRICT,

    INDEX idx_users_merchant_id (merchant_id),
    INDEX idx_users_status (status),
    INDEX idx_users_merchant_status (merchant_id, status),
    INDEX idx_users_last_login (last_login_at),
    INDEX idx_users_locked_until (locked_until)
);

-- DOWN
DROP TABLE IF EXISTS users;