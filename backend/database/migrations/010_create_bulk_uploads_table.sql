-- UP
CREATE TABLE bulk_uploads (
   id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

   merchant_id BIGINT UNSIGNED NOT NULL,
   uploaded_by_user_id BIGINT UNSIGNED NOT NULL,

   file_name VARCHAR(255) NOT NULL,
   file_path VARCHAR(500) NOT NULL,

   total_rows INT UNSIGNED NOT NULL DEFAULT 0,
   successful_rows INT UNSIGNED NOT NULL DEFAULT 0,
   failed_rows INT UNSIGNED NOT NULL DEFAULT 0,

   status ENUM(
        'uploaded',
        'validating',
        'validated',
        'processing',
        'completed',
        'failed'
    ) NOT NULL DEFAULT 'uploaded',

   created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
   updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
       ON UPDATE CURRENT_TIMESTAMP,

   CONSTRAINT fk_bulk_merchant
       FOREIGN KEY (merchant_id) REFERENCES merchants(id)
           ON UPDATE CASCADE ON DELETE RESTRICT,

   CONSTRAINT fk_bulk_user
       FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id)
           ON UPDATE CASCADE ON DELETE RESTRICT,

   INDEX idx_bulk_merchant (merchant_id),
   INDEX idx_bulk_status (status),
   INDEX idx_bulk_created (created_at)
);

-- DOWN
DROP TABLE IS EXISTS bulk_uploads;