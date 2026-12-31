-- UP

CREATE TABLE pickup_requests
(
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    requested_by_user_id BIGINT UNSIGNED NOT NULL,

    pickup_reference VARCHAR(50)  NOT NULL UNIQUE,

    pickup_contact_name VARCHAR(150) NOT NULL,
    pickup_phone VARCHAR(30)  NOT NULL,
    pickup_address TEXT NOT NULL,
    pickup_city VARCHAR(100) NOT NULL,

    requested_date DATE NOT NULL,
    preferred_time VARCHAR(50) DEFAULT NULL,

    total_parcels SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    instructions VARCHAR(500) DEFAULT NULL,

    status ENUM(
        'pending',
        'confirmed',
        'assigned',
        'picked_up',
        'completed',
        'rejected',
        'cancelled'
    ) NOT NULL DEFAULT 'pending',

    rejection_reason VARCHAR(500) DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_pickups_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants (id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_pickups_user
        FOREIGN KEY (requested_by_user_id) REFERENCES users (id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_pickups_merchant_status (merchant_id, status),
    INDEX idx_pickups_requested_date (requested_date)
);

-- DOWN
DROP TABLE IF EXISTS pickup_requests;