<?php

declare(strict_types=1);

/** @var Database $db */
$db = require __DIR__ . '/../config/database.php';

$migrationPath = __DIR__ . '/../database/migrations';

/**
 * Create the migration tracking table.
 */
function createMigrationTable(Database $db): void
{
    $db->query("
        CREATE TABLE IF NOT EXISTS migrations (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            migration VARCHAR(255) NOT NULL UNIQUE,
            batch INT UNSIGNED NOT NULL,
            executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ");
}

/**
 * Run pending migrations.
 */
function migrate(Database $db, string $migrationPath): void
{
    createMigrationTable($db);

    $files = glob($migrationPath . '/*.sql') ?: [];

    sort($files);

    $executed = $db->fetchAll(
        "SELECT migration FROM migrations"
    );

    $executedNames = array_column($executed, 'migration');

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

        echo "\nMigrating: {$name}\n";

        $db->pdo()->exec(trim($matches[1]));

        $db->insert(
            "INSERT INTO migrations (migration, batch) VALUES (?, ?)",
            [$name, $batch]
        );

        echo "Migrated: {$name}\n";

        $count++;
    }

    echo "\n{$count} migration(s) executed.\n";
}

/**
 * Drop all tables and rerun migrations.
 */
function fresh(Database $db, string $migrationPath, bool $force = false): void
{
    if (!$force) {
        if (!function_exists('readline')) {
            throw new RuntimeException(
                "Interactive confirmation unavailable. Use --force."
            );
        }

        echo "WARNING: This will delete ALL tables and their data.\n";
        echo "Are you sure you want to continue? (yes/no): ";

        $confirmation = strtolower(trim(readline()));

        if ($confirmation !== 'yes') {
            echo "Fresh migration cancelled.\n";
            return;
        }
    }

    echo "\nDropping all tables...\n";

    $db->pdo()->exec("SET FOREIGN_KEY_CHECKS = 0");

    try {
        $tables = $db->fetchAll("
            SELECT TABLE_NAME
            FROM information_schema.TABLES
            WHERE TABLE_SCHEMA = DATABASE()
            AND TABLE_TYPE = 'BASE TABLE'
        ");

        foreach ($tables as $table) {
            $tableName = str_replace(
                '`',
                '``',
                $table['TABLE_NAME']
            );

            $db->pdo()->exec(
                "DROP TABLE IF EXISTS `{$tableName}`"
            );

            echo "Dropped: {$table['TABLE_NAME']}\n";
        }
    } finally {
        $db->pdo()->exec("SET FOREIGN_KEY_CHECKS = 1");
    }

    echo "\nAll tables dropped.\n";
    echo "Running migrations...\n\n";

    migrate($db, $migrationPath);
}

/**
 * Display migration status.
 */
function status(Database $db): void
{
    $tableExists = $db->fetchOne("
        SELECT TABLE_NAME
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'migrations'
    ");

    if ($tableExists === null) {
        echo "No migrations have been executed.\n";
        return;
    }

    $migrations = $db->fetchAll("
        SELECT migration, batch, executed_at
        FROM migrations
        ORDER BY id ASC
    ");

    if (empty($migrations)) {
        echo "No migrations have been executed.\n";
        return;
    }

    echo "\nMigration Status\n";
    echo str_repeat('-', 75) . "\n";

    foreach ($migrations as $migration) {
        printf(
            "Migrated | Batch: %-4s | %s | %s\n",
            $migration['batch'],
            $migration['migration'],
            $migration['executed_at']
        );
    }

    echo str_repeat('-', 75) . "\n";
    echo count($migrations) . " migration(s) executed.\n";
}

$command = $argv[1] ?? 'migrate';
$force = in_array('--force', $argv, true);

try {
    switch ($command) {
        case 'migrate':
            migrate($db, $migrationPath);
            break;

        case 'fresh':
            fresh($db, $migrationPath, $force);
            break;

        case 'status':
            status($db);
            break;

        default:
            echo "Unknown command: {$command}\n\n";
            echo "Available commands:\n";
            echo "  migrate              Run pending migrations\n";
            echo "  fresh                Drop all tables and rerun migrations\n";
            echo "  fresh --force        Skip confirmation\n";
            echo "  status               Show migration status\n";
            exit(1);
    }
} catch (Throwable $e) {
    fwrite(STDERR, "\nMigration error: {$e->getMessage()}\n");
    exit(1);
}
