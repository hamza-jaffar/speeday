-- UP
CREATE TABLE pickup_request_shipments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    pickup_request_id BIGINT UNSIGNED NOT NULL,
    shipment_id BIGINT UNSIGNED NOT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_prs_pickup
        FOREIGN KEY (pickup_request_id) REFERENCES pickup_requests(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_prs_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    UNIQUE KEY uq_pickup_shipment (pickup_request_id, shipment_id),
    INDEX idx_prs_shipment (shipment_id)
);

-- DOWN
DROP TABLE IF EXISTS pickup_request_shipments;