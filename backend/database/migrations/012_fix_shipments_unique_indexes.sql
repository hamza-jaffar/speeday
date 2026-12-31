-- UP
ALTER TABLE shipments
    DROP INDEX merchant_id,
    ADD UNIQUE INDEX uq_shipments_tracking_number (tracking_number);

-- DOWN
ALTER TABLE shipments
    DROP INDEX uq_shipments_tracking_number,
    ADD UNIQUE INDEX merchant_id (merchant_id);
