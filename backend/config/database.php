<?php

declare(strict_types=1);

$host = $_ENV['DB_HOST'] ?? '127.0.0.1';
$port = (int) ($_ENV['DB_PORT'] ?? 3306);
$database = $_ENV['DATABASE_NAME'] ?? 'speeday';
$username = $_ENV['DATABASE_USERNAME'] ?? 'root';
$password = $_ENV['DATABASE_PASSWORD'] ?? '';

final class Database
{
    private PDO $pdo;

    public function __construct(
        string $host,
        string $database,
        string $username,
        #[\SensitiveParameter] string $password,
        int $port = 3306,
        string $charset = 'utf8mb4',
        array $options = []
    ) {
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $host,
            $port,
            $database,
            $charset
        );

        $defaultOptions = [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
            PDO::ATTR_STRINGIFY_FETCHES  => false,
        ];

        $this->pdo = new PDO(
            $dsn,
            $username,
            $password,
            $options + $defaultOptions
        );
    }

    /**
     * Prepare and execute a SQL query.
     */
    public function query(string $sql, array $params = []): PDOStatement
    {
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute($params);

        return $stmt;
    }

    /**
     * Fetch a single record.
     */
    public function fetchOne(string $sql, array $params = []): ?array
    {
        $row = $this->query($sql, $params)->fetch();

        return $row === false ? null : $row;
    }

    /**
     * Fetch multiple records.
     */
    public function fetchAll(string $sql, array $params = []): array
    {
        return $this->query($sql, $params)->fetchAll();
    }

    /**
     * Execute an INSERT query and return the inserted ID.
     */
    public function insert(string $sql, array $params = []): string
    {
        $this->query($sql, $params);

        return $this->pdo->lastInsertId();
    }

    /**
     * Execute an UPDATE or DELETE query.
     */
    public function execute(string $sql, array $params = []): int
    {
        return $this->query($sql, $params)->rowCount();
    }

    /**
     * Execute queries inside a database transaction.
     *
     * @throws Throwable
     */
    public function transaction(callable $callback): mixed
    {
        $this->pdo->beginTransaction();

        try {
            $result = $callback($this);

            $this->pdo->commit();

            return $result;
        } catch (Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }

            throw $e;
        }
    }

    /**
     * Get the underlying PDO connection.
     */
    public function pdo(): PDO
    {
        return $this->pdo;
    }
}

return new Database(
    host: $host,
    database: $database,
    username: $username,
    password: $password,
    port: $port
);
