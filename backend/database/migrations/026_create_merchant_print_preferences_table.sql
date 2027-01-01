-- UP
CREATE TABLE merchant_print_preferences (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    merchant_id BIGINT UNSIGNED NOT NULL UNIQUE,

    default_label_size ENUM(
        '4x6',
        'a4_2up',
        'a4_4up'
    ) NOT NULL DEFAULT '4x6',

    copies_per_parcel TINYINT UNSIGNED NOT NULL DEFAULT 1,

    consignee_only BOOLEAN NOT NULL DEFAULT FALSE,
    hide_contents_in_consignee_only BOOLEAN NOT NULL DEFAULT TRUE,
    hide_charges_in_consignee_only BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_print_prefs_merchant
        FOREIGN KEY (merchant_id) REFERENCES merchants(id)
            ON UPDATE CASCADE ON DELETE CASCADE
);

-- DOWN
DROP TABLE IF EXISTS merchant_print_preferences;
