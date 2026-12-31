-- UP
CREATE TABLE shipments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL UNIQUE,
    created_by_user_id BIGINT UNSIGNED NOT NULL,

    tracking_number VARCHAR(50) NOT NULL,
    order_reference VARCHAR(100) DEFAULT NULL,

    sender_name VARCHAR(150) NOT NULL,
    sender_phone VARCHAR(30) NOT NULL,
    pickup_address TEXT NOT NULL,
    pickup_city VARCHAR(100) NOT NULL,

    receiver_name VARCHAR(150) NOT NULL,
    receiver_phone VARCHAR(30) NOT NULL,
    receiver_alternate_phone VARCHAR(30) DEFAULT NULL,
    delivery_address TEXT NOT NULL,
    delivery_city VARCHAR(100) NOT NULL,
    delivery_instructions VARCHAR(500) DEFAULT NULL,

    parcel_description VARCHAR(255) DEFAULT NULL,
    quantity SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    weight DECIMAL(10,2) NOT NULL,
    length DECIMAL(10,2) DEFAULT NULL,
    width DECIMAL(10,2) DEFAULT NULL,
    height DECIMAL(10,2) DEFAULT NULL,
    declared_value DECIMAL(12,2) DEFAULT NULL,

    payment_type ENUM('cod', 'prepaid') NOT NULL DEFAULT 'cod',
    cod_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,

    shipping_charges DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    fuel_charges DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    other_charges DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total_charges DECIMAL(12,2) NOT NULL DEFAULT 0.00,

    currency CHAR(3) NOT NULL DEFAULT 'PKR',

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
    ) NOT NULL DEFAULT 'pending',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_shipments_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_shipments_user
        FOREIGN KEY (created_by_user_id) REFERENCES users(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_shipments_merchant (merchant_id),
    INDEX idx_shipments_status (status),
    INDEX idx_shipments_merchant_status (merchant_id, status),
    INDEX idx_shipments_order_reference (merchant_id, order_reference),
    INDEX idx_shipments_created_at (created_at),
    INDEX idx_shipments_delivery_city (delivery_city)
);

-- DOWN
DROP TABLE IF EXISTS shipments