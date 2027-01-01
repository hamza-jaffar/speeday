-- UP
CREATE TABLE complaint_tickets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    ticket_number VARCHAR(50) NOT NULL UNIQUE,
    merchant_id BIGINT UNSIGNED NOT NULL,
    created_by_user_id BIGINT UNSIGNED DEFAULT NULL,
    shipment_id BIGINT UNSIGNED DEFAULT NULL,
    tracking_number VARCHAR(50) DEFAULT NULL,

    category VARCHAR(60) NOT NULL,
    priority ENUM('normal', 'high', 'critical') NOT NULL DEFAULT 'normal',

    subject VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,

    status ENUM(
        'new',
        'in_progress',
        'waiting_for_merchant',
        'resolved',
        'closed'
    ) NOT NULL DEFAULT 'new',

    has_unread_support_reply BOOLEAN NOT NULL DEFAULT FALSE,
    resolution_note TEXT NULL DEFAULT NULL,

    resolved_at TIMESTAMP NULL DEFAULT NULL,
    closed_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_complaints_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_complaints_user
        FOREIGN KEY (created_by_user_id) REFERENCES users(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    CONSTRAINT fk_complaints_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    INDEX idx_complaints_merchant_status (merchant_id, status),
    INDEX idx_complaints_merchant_created (merchant_id, created_at),
    INDEX idx_complaints_tracking (merchant_id, tracking_number),
    INDEX idx_complaints_unread (merchant_id, has_unread_support_reply)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE complaint_messages (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    ticket_id BIGINT UNSIGNED NOT NULL,
    merchant_id BIGINT UNSIGNED NOT NULL,
    sender_user_id BIGINT UNSIGNED DEFAULT NULL,

    sender_role ENUM('merchant', 'support', 'system') NOT NULL DEFAULT 'merchant',
    sender_name VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,

    is_read BOOLEAN NOT NULL DEFAULT TRUE,
    read_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_complaint_messages_ticket
        FOREIGN KEY (ticket_id) REFERENCES complaint_tickets(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_complaint_messages_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_complaint_messages_user
        FOREIGN KEY (sender_user_id) REFERENCES users(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    INDEX idx_complaint_messages_ticket (ticket_id, created_at),
    INDEX idx_complaint_messages_merchant (merchant_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE complaint_attachments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    ticket_id BIGINT UNSIGNED NOT NULL,
    message_id BIGINT UNSIGNED DEFAULT NULL,
    merchant_id BIGINT UNSIGNED NOT NULL,

    original_name VARCHAR(255) NOT NULL,
    stored_name VARCHAR(120) NOT NULL UNIQUE,
    mime_type VARCHAR(100) NOT NULL,
    file_size INT UNSIGNED NOT NULL,
    storage_path VARCHAR(255) NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_complaint_attachments_ticket
        FOREIGN KEY (ticket_id) REFERENCES complaint_tickets(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_complaint_attachments_message
        FOREIGN KEY (message_id) REFERENCES complaint_messages(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    CONSTRAINT fk_complaint_attachments_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_complaint_attachments_ticket (ticket_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE complaint_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    ticket_id BIGINT UNSIGNED NOT NULL,
    merchant_id BIGINT UNSIGNED NOT NULL,

    event_type VARCHAR(60) NOT NULL,
    description VARCHAR(500) NOT NULL,
    from_status VARCHAR(40) DEFAULT NULL,
    to_status VARCHAR(40) DEFAULT NULL,
    actor_role VARCHAR(30) NOT NULL DEFAULT 'merchant',
    actor_name VARCHAR(150) DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_complaint_events_ticket
        FOREIGN KEY (ticket_id) REFERENCES complaint_tickets(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_complaint_events_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_complaint_events_ticket (ticket_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DOWN
DROP TABLE IF EXISTS complaint_events;
DROP TABLE IF EXISTS complaint_attachments;
DROP TABLE IF EXISTS complaint_messages;
DROP TABLE IF EXISTS complaint_tickets;
