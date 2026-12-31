-- UP
CREATE TABLE bulk_upload_rows (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    bulk_upload_id BIGINT UNSIGNED NOT NULL,
    row_number INT UNSIGNED NOT NULL,

    row_data JSON NOT NULL,

    status ENUM(
        'pending',
        'valid',
        'invalid',
        'processed',
        'failed'
    ) NOT NULL DEFAULT 'pending',

    error_message TEXT DEFAULT NULL,

    shipment_id BIGINT UNSIGNED DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_bulk_rows_upload
        FOREIGN KEY (bulk_upload_id) REFERENCES bulk_uploads(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_bulk_rows_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE SET NULL,

    UNIQUE KEY uq_bulk_row_number (bulk_upload_id, row_number),
    INDEX idx_bulk_rows_status (bulk_upload_id, status)
);

-- DOWN
DROP TABLE IF EXISTS bulk_upload_rows;