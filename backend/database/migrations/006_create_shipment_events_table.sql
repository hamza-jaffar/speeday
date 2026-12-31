-- UP
CREATE TABLE shipment_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    shipment_id BIGINT UNSIGNED NOT NULL,
    merchant_id BIGINT UNSIGNED NOT NULL,

    event_type VARCHAR(100) NOT NULL,
    description VARCHAR(500) NOT NULL,

    location VARCHAR(150) DEFAULT NULL,

    status ENUM(
        'pending',
        'booked',
        'pickup_requested',
        'picked_up',
        'in_transit',
        'out_for_delivery',
        'delivered',
        'delivery_failed',
        'returned',
        'cancelled'
    ) NOT NULL,

    event_source ENUM(
        'system',
        'courier',
        'merchant',
        'staff'
    ) NOT NULL DEFAULT 'system',

    event_time TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_shipment_events_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments (id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_shipment_events_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants (id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_events_shipment_time (shipment_id, event_time),
    INDEX idx_events_merchant (merchant_id),
    INDEX idx_events_status (status)
);

-- DOWN
DROP TABLE IF EXISTS shipment_events;