<?php

declare(strict_types=1);

namespace Service\Audit;

use Core\Request;
use Core\RequestContext;
use Database;
use PDO;
use Throwable;

class AuditLogService
{
    private const SENSITIVE_KEYS = [
        'password',
        'password_confirmation',
        'current_password',
        'new_password',
        'remember_token',
        'token',
        'secret',
        'api_key',
        'key_hash',
        'authorization',
    ];

    public function __construct(private Database $db) {}

    /**
     * Record an audit log entry. Never interrupts the primary request if logging fails.
     */
    public function log(
        string $action,
        string $module,
        ?string $description = null,
        ?string $entityType = null,
        ?int $entityId = null,
        ?array $oldValues = null,
        ?array $newValues = null,
        ?int $merchantId = null,
        ?int $userId = null
    ): void {
        try {
            $contextMerchant = RequestContext::merchant();
            $contextUser = RequestContext::user();

            $resolvedMerchantId = $merchantId ?? ($contextMerchant !== null ? (int) $contextMerchant['id'] : null);
            $resolvedUserId = $userId ?? ($contextUser !== null ? (int) $contextUser['id'] : null);

            $sanitizedOld = $oldValues !== null ? $this->sanitize($oldValues) : null;
            $sanitizedNew = $newValues !== null ? $this->sanitize($newValues) : null;

            $requestUrl = $_SERVER['REQUEST_URI'] ?? Request::url();
            if (is_string($requestUrl) && strlen($requestUrl) > 500) {
                $requestUrl = substr($requestUrl, 0, 500);
            }

            $desc = $description !== null ? mb_substr($description, 0, 500) : null;

            $this->db->insert(
                'INSERT INTO audit_logs (
                    merchant_id, user_id, action, module, description,
                    entity_type, entity_id, old_values, new_values,
                    ip_address, user_agent, request_method, request_url
                ) VALUES (
                    :merchant_id, :user_id, :action, :module, :description,
                    :entity_type, :entity_id, :old_values, :new_values,
                    :ip_address, :user_agent, :request_method, :request_url
                )',
                [
                    'merchant_id' => $resolvedMerchantId,
                    'user_id' => $resolvedUserId,
                    'action' => mb_substr($action, 0, 100),
                    'module' => mb_substr($module, 0, 100),
                    'description' => $desc,
                    'entity_type' => $entityType !== null ? mb_substr($entityType, 0, 100) : null,
                    'entity_id' => $entityId,
                    'old_values' => $sanitizedOld !== null ? json_encode($sanitizedOld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
                    'new_values' => $sanitizedNew !== null ? json_encode($sanitizedNew, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
                    'ip_address' => Request::ip(),
                    'user_agent' => Request::userAgent(),
                    'request_method' => mb_substr(Request::method(), 0, 10),
                    'request_url' => $requestUrl,
                ]
            );
        } catch (Throwable $e) {
            error_log('AuditLogService::log failed: ' . $e->getMessage());
        }
    }

    public function list(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        $where = ['al.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['module'])) {
            $where[] = 'al.module = :module';
            $params['module'] = trim((string) $filters['module']);
        }

        if (!empty($filters['action'])) {
            $where[] = 'al.action = :action';
            $params['action'] = trim((string) $filters['action']);
        }

        if (!empty($filters['entity_type'])) {
            $where[] = 'al.entity_type = :entity_type';
            $params['entity_type'] = trim((string) $filters['entity_type']);
        }

        if (!empty($filters['date_from'])) {
            $where[] = 'DATE(al.created_at) >= :date_from';
            $params['date_from'] = $filters['date_from'];
        }

        if (!empty($filters['date_to'])) {
            $where[] = 'DATE(al.created_at) <= :date_to';
            $params['date_to'] = $filters['date_to'];
        }

        if (!empty($filters['search'])) {
            $searchVal = '%' . trim((string) $filters['search']) . '%';
            $where[] = '(al.description LIKE :s_desc OR al.action LIKE :s_act OR al.module LIKE :s_mod OR al.entity_type LIKE :s_ent OR u.name LIKE :s_user OR al.ip_address LIKE :s_ip)';
            $params['s_desc'] = $searchVal;
            $params['s_act'] = $searchVal;
            $params['s_mod'] = $searchVal;
            $params['s_ent'] = $searchVal;
            $params['s_user'] = $searchVal;
            $params['s_ip'] = $searchVal;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM audit_logs al LEFT JOIN users u ON u.id = al.user_id WHERE {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT al.*, u.name AS user_name, u.email AS user_email
                FROM audit_logs al
                LEFT JOIN users u ON u.id = al.user_id
                WHERE {$whereSql}
                ORDER BY al.created_at DESC, al.id DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $logs = array_map([$this, 'formatLog'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        $modulesStmt = $pdo->prepare(
            'SELECT DISTINCT module FROM audit_logs WHERE merchant_id = :merchant_id ORDER BY module ASC'
        );
        $modulesStmt->execute(['merchant_id' => $merchantId]);
        $modules = array_column($modulesStmt->fetchAll(PDO::FETCH_ASSOC), 'module');

        $actionsStmt = $pdo->prepare(
            'SELECT DISTINCT action FROM audit_logs WHERE merchant_id = :merchant_id ORDER BY action ASC'
        );
        $actionsStmt->execute(['merchant_id' => $merchantId]);
        $actions = array_column($actionsStmt->fetchAll(PDO::FETCH_ASSOC), 'action');

        return [
            'logs' => $logs,
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
            'filters' => [
                'modules' => $modules,
                'actions' => $actions,
            ],
        ];
    }

    public function getById(int $merchantId, int $id): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT al.*, u.name AS user_name, u.email AS user_email
             FROM audit_logs al
             LEFT JOIN users u ON u.id = al.user_id
             WHERE al.id = ? AND al.merchant_id = ?
             LIMIT 1',
            [$id, $merchantId]
        );

        return $row !== null ? $this->formatLog($row) : null;
    }

    private function formatLog(array $row): array
    {
        $oldValues = $row['old_values'] !== null ? json_decode((string) $row['old_values'], true) : null;
        $newValues = $row['new_values'] !== null ? json_decode((string) $row['new_values'], true) : null;

        return [
            'id' => (int) $row['id'],
            'merchant_id' => $row['merchant_id'] !== null ? (int) $row['merchant_id'] : null,
            'user_id' => $row['user_id'] !== null ? (int) $row['user_id'] : null,
            'user_name' => $row['user_name'] ?? null,
            'user_email' => $row['user_email'] ?? null,
            'action' => $row['action'],
            'module' => $row['module'],
            'description' => $row['description'],
            'entity_type' => $row['entity_type'],
            'entity_id' => $row['entity_id'] !== null ? (int) $row['entity_id'] : null,
            'old_values' => is_array($oldValues) ? $oldValues : null,
            'new_values' => is_array($newValues) ? $newValues : null,
            'ip_address' => $row['ip_address'],
            'user_agent' => $row['user_agent'],
            'request_method' => $row['request_method'],
            'request_url' => $row['request_url'],
            'created_at' => $row['created_at'],
        ];
    }

    private function sanitize(array $data): array
    {
        $clean = [];
        foreach ($data as $key => $value) {
            if (is_string($key) && in_array(strtolower($key), self::SENSITIVE_KEYS, true)) {
                $clean[$key] = '[REDACTED]';
                continue;
            }
            if (is_array($value)) {
                $clean[$key] = $this->sanitize($value);
            } else {
                $clean[$key] = $value;
            }
        }
        return $clean;
    }
}
