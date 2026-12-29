-- UP
CREATE TABLE merchants (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    merchant_code VARCHAR(50) NOT NULL UNIQUE,
    business_name VARCHAR(150) NOT NULL,
    business_email VARCHAR(191) NOT NULL UNIQUE,
    business_phone VARCHAR(30) NOT NULL,
    business_address VARCHAR(500) NOT NULL,

    city VARCHAR(100) DEFAULT NULL,
    country VARCHAR(100) NOT NULL DEFAULT 'Pakistan',

    status ENUM('active', 'suspended', 'deactivated', 'pending') NOT NULL DEFAULT 'pending',
    suspension_reason VARCHAR(500) DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_merchants_business_name (business_name),
    INDEX idx_merchants_business_phone (business_phone),
    INDEX idx_merchants_status (status),
    INDEX idx_merchants_city (city),
    INDEX idx_merchants_created_at (created_at)
);

-- DOWN
DROP TABLE IF EXISTS merchants;