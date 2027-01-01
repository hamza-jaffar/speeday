-- UP
CREATE TABLE credit_invoices (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    invoice_number VARCHAR(60) NOT NULL UNIQUE,

    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,

    total_shipments INT UNSIGNED NOT NULL DEFAULT 0,

    shipment_charges DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    packaging_charges DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    special_service_charges DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    insurance_charges DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    adjustments DECIMAL(14,2) NOT NULL DEFAULT 0.00,

    total_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    amount_paid DECIMAL(14,2) NOT NULL DEFAULT 0.00,
    outstanding_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,

    currency CHAR(3) NOT NULL DEFAULT 'PKR',

    status ENUM(
        'draft',
        'issued',
        'partially_paid',
        'paid',
        'overdue',
        'cancelled'
    ) NOT NULL DEFAULT 'issued',

    notes VARCHAR(500) DEFAULT NULL,
    paid_at TIMESTAMP NULL DEFAULT NULL,
    cancelled_at TIMESTAMP NULL DEFAULT NULL,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_credit_invoices_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT uq_credit_invoices_merchant_period
        UNIQUE (merchant_id, period_start, period_end),

    INDEX idx_credit_invoices_merchant_status (merchant_id, status),
    INDEX idx_credit_invoices_due_date (due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE credit_ledger_entries (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL,
    shipment_id BIGINT UNSIGNED DEFAULT NULL,
    invoice_id BIGINT UNSIGNED DEFAULT NULL,

    entry_reference VARCHAR(60) NOT NULL UNIQUE,
    idempotency_key VARCHAR(191) DEFAULT NULL,

    entry_type ENUM(
        'shipment_charge',
        'packaging_charge',
        'special_service_charge',
        'insurance_charge',
        'additional_charge',
        'invoice_payment',
        'credit_adjustment',
        'charge_reversal'
    ) NOT NULL,

    direction ENUM(
        'debit',
        'credit'
    ) NOT NULL,

    amount DECIMAL(14,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'PKR',

    description VARCHAR(500) NOT NULL,
    external_reference VARCHAR(150) DEFAULT NULL,
    entry_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_credit_ledger_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_credit_ledger_shipment
        FOREIGN KEY (shipment_id) REFERENCES shipments(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_credit_ledger_invoice
        FOREIGN KEY (invoice_id) REFERENCES credit_invoices(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT uq_credit_ledger_merchant_idempotency
        UNIQUE (merchant_id, idempotency_key),

    INDEX idx_credit_ledger_merchant_date (merchant_id, entry_date),
    INDEX idx_credit_ledger_merchant_type (merchant_id, entry_type),
    INDEX idx_credit_ledger_invoice (invoice_id),
    INDEX idx_credit_ledger_shipment (shipment_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE credit_invoice_payments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    invoice_id BIGINT UNSIGNED NOT NULL,
    merchant_id BIGINT UNSIGNED NOT NULL,
    ledger_entry_id BIGINT UNSIGNED DEFAULT NULL,

    payment_reference VARCHAR(100) NOT NULL UNIQUE,
    amount DECIMAL(14,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'PKR',

    payment_method VARCHAR(50) NOT NULL DEFAULT 'bank_transfer',
    payment_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes VARCHAR(500) DEFAULT NULL,
    confirmed_by_source VARCHAR(60) NOT NULL DEFAULT 'finance_staff',

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_credit_payments_invoice
        FOREIGN KEY (invoice_id) REFERENCES credit_invoices(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_credit_payments_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    CONSTRAINT fk_credit_payments_ledger
        FOREIGN KEY (ledger_entry_id) REFERENCES credit_ledger_entries(id)
            ON UPDATE CASCADE ON DELETE RESTRICT,

    INDEX idx_credit_payments_merchant (merchant_id, payment_date),
    INDEX idx_credit_payments_invoice (invoice_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- DOWN
DROP TABLE IF EXISTS credit_invoice_payments;
DROP TABLE IF EXISTS credit_ledger_entries;
DROP TABLE IF EXISTS credit_invoices;
