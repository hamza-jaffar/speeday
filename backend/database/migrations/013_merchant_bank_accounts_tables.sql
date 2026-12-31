-- UP
CREATE TABLE merchant_bank_accounts (
     id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
     merchant_id BIGINT UNSIGNED NOT NULL,

     bank_name VARCHAR(150) NOT NULL,
     account_title VARCHAR(150) NOT NULL,
     account_number VARCHAR(100) NOT NULL,
     iban VARCHAR(34) DEFAULT NULL,

     branch_name VARCHAR(150) DEFAULT NULL,
     branch_code VARCHAR(30) DEFAULT NULL,

     is_default BOOLEAN NOT NULL DEFAULT FALSE,

     status ENUM(
        'pending',
        'verified',
        'rejected',
        'inactive'
    ) NOT NULL DEFAULT 'pending',

     verified_at TIMESTAMP NULL DEFAULT NULL,

     created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
     updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
         ON UPDATE CURRENT_TIMESTAMP,

     CONSTRAINT fk_bank_accounts_merchant
         FOREIGN KEY (merchant_id) REFERENCES merchants(id)
             ON UPDATE CASCADE ON DELETE RESTRICT,

     INDEX idx_bank_accounts_merchant (merchant_id),
     INDEX idx_bank_accounts_status (merchant_id, status)
);

-- DOWN
DROP TABLE IF EXISTS merchant_bank_accounts;