<?php

declare(strict_types=1);

/** @var Database $db */
$db = require __DIR__ . '/../config/database.php';

$migrationPath = __DIR__ . '/../database/migrations';

// Create migration tracking table.
$db->query("
    CREATE TABLE IF NOT EXISTS migrations (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        migration VARCHAR(255) NOT NULL UNIQUE,
        batch INT UNSIGNED NOT NULL,
        executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
");

// Get migration files.
$files = glob($migrationPath . '/*.sql') ?: [];

sort($files);

// Get already executed migrations.
$executed = $db->fetchAll(
    "SELECT migration FROM migrations"
);

$executedNames = array_column($executed, 'migration');

// Determine next batch.
$batch = (int) ($db->fetchOne(
        "SELECT COALESCE(MAX(batch), 0) AS batch FROM migrations"
    )['batch'] ?? 0) + 1;

$count = 0;

foreach ($files as $file) {
    $name = basename($file);

    if (in_array($name, $executedNames, true)) {
        continue;
    }

    $content = file_get_contents($file);

    if ($content === false) {
        throw new RuntimeException("Cannot read migration: {$name}");
    }

    if (!preg_match(
        '/-- UP\s*(.*?)\s*-- DOWN/s',
        $content,
        $matches
    )) {
        throw new RuntimeException("Invalid migration: {$name}");
    }

    echo "Migrating: {$name}\n";

    $db->pdo()->exec(trim($matches[1]));

    $db->insert(
        "INSERT INTO migrations (migration, batch) VALUES (?, ?)",
        [$name, $batch]
    );

    echo "Migrated: {$name}\n";

    $count++;
}

echo "\n{$count} migration(s) executed.\n";
