-- UP
CREATE TABLE load_sheet_shipments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    load_sheet_id BIGINT UNSIGNED NOT NULL,
    shipment_id BIGINT UNSIGNED NOT NULL UNIQUE,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_lss_load_sheet
        FOREIGN KEY (load_sheet_id) REFERENCES load_sheets(id)
            ON UPDATE CASCADE ON DELETE CASCADE,

    CONSTRAINT fk_lss_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_lss_load_sheet (load_sheet_id)
);

-- DOWN
DROP TABLE IF EXISTS load_sheet_shipments;
