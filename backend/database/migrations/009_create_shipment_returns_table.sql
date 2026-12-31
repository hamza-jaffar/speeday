-- UP
CREATE TABLE shipment_returns (
   id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

   shipment_id BIGINT UNSIGNED NOT NULL,
   merchant_id BIGINT UNSIGNED NOT NULL,
   requested_by_user_id BIGINT UNSIGNED DEFAULT NULL,

   return_reference VARCHAR(50) NOT NULL UNIQUE,

   return_type ENUM(
        'rto',
        'merchant_requested'
    ) NOT NULL DEFAULT 'rto',

   reason VARCHAR(500) NOT NULL,

   status ENUM(
        'requested',
        'approved',
        'in_transit',
        'received',
        'rejected',
        'cancelled'
    ) NOT NULL DEFAULT 'requested',

   requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
   completed_at TIMESTAMP NULL DEFAULT NULL,

   created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
   updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
       ON UPDATE CURRENT_TIMESTAMP,

   CONSTRAINT fk_returns_shipment
       FOREIGN KEY (shipment_id) REFERENCES shipments(id)
           ON UPDATE CASCADE ON DELETE RESTRICT,

   CONSTRAINT fk_returns_merchant
       FOREIGN KEY (merchant_id) REFERENCES merchants(id)
           ON UPDATE CASCADE ON DELETE RESTRICT,

   CONSTRAINT fk_returns_user
       FOREIGN KEY (requested_by_user_id) REFERENCES users(id)
           ON UPDATE CASCADE ON DELETE SET NULL,

   INDEX idx_returns_merchant_status (merchant_id, status),
   INDEX idx_returns_shipment (shipment_id)
);

-- DOWN
DROP TABLE IF EXISTS shipment_returns;