<?php

declare(strict_types=1);

namespace Service\Finance;

use Database;
use DomainException;
use PDO;
use Throwable;

class FinanceService
{
    public const COD_STATUSES = [
        'pending',
        'collected',
        'partially_collected',
        'failed',
        'reversed',
    ];

    public const SETTLEMENT_STATUSES = [
        'pending',
        'processing',
        'paid',
        'failed',
        'cancelled',
    ];

    public const TRANSACTION_TYPES = [
        'cod_collection',
        'shipping_charge',
        'other_charge',
        'adjustment',
        'refund',
        'reversal',
    ];

    public const TRANSACTION_STATUSES = [
        'pending',
        'available',
        'settled',
        'reversed',
    ];

    public function __construct(private Database $db) {}

    /**
     * Complete overview snapshot scoped strictly to the authenticated merchant.
     */
    public function getOverview(int $merchantId): array
    {
        $codSummary = $this->getCodSummary($merchantId);
        $txSummary = $this->getTransactionSummary($merchantId);
        $settlementSummary = $this->getSettlementSummary($merchantId);

        $defaultBank = $this->db->fetchOne(
            "SELECT * FROM merchant_bank_accounts
             WHERE merchant_id = ? AND status != 'inactive'
             ORDER BY is_default DESC, id DESC
             LIMIT 1",
            [$merchantId]
        );

        $bankCountRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS cnt FROM merchant_bank_accounts
             WHERE merchant_id = ? AND status != 'inactive'",
            [$merchantId]
        );

        $recentSettlements = $this->listSettlements($merchantId, ['page' => 1, 'per_page' => 5])['settlements'];
        $recentTransactions = $this->listTransactions($merchantId, ['page' => 1, 'per_page' => 6])['transactions'];

        return [
            'currency' => 'PKR',
            'cod' => $codSummary,
            'ledger' => $txSummary,
            'settlements' => $settlementSummary,
            'bank_accounts_count' => (int) ($bankCountRow['cnt'] ?? 0),
            'default_bank_account' => $defaultBank !== null ? $this->formatBankAccount($defaultBank) : null,
            'recent_settlements' => $recentSettlements,
            'recent_transactions' => $recentTransactions,
        ];
    }

    // -------------------------------------------------------------------------
    // Bank Accounts
    // -------------------------------------------------------------------------

    public function listBankAccounts(int $merchantId): array
    {
        $rows = $this->db->fetchAll(
            'SELECT * FROM merchant_bank_accounts
             WHERE merchant_id = ?
             ORDER BY is_default DESC, status ASC, created_at DESC, id DESC',
            [$merchantId]
        );

        return array_map([$this, 'formatBankAccount'], $rows);
    }

    public function getBankAccountById(int $merchantId, int $id): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT * FROM merchant_bank_accounts WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        return $row !== null ? $this->formatBankAccount($row) : null;
    }

    /**
     * @throws Throwable
     */
    public function createBankAccount(int $merchantId, array $data): array
    {
        $existingCount = (int) ($this->db->fetchOne(
            "SELECT COUNT(*) AS cnt FROM merchant_bank_accounts WHERE merchant_id = ? AND status != 'inactive'",
            [$merchantId]
        )['cnt'] ?? 0);

        $isDefault = !empty($data['is_default']) || $existingCount === 0;
        $iban = !empty($data['iban'])
            ? strtoupper(preg_replace('/\s+/', '', (string) $data['iban']) ?? '')
            : null;

        return $this->db->transaction(function (Database $db) use ($merchantId, $data, $isDefault, $iban) {
            if ($isDefault) {
                $db->execute(
                    'UPDATE merchant_bank_accounts SET is_default = 0 WHERE merchant_id = ?',
                    [$merchantId]
                );
            }

            $id = (int) $db->insert(
                'INSERT INTO merchant_bank_accounts (
                    merchant_id, bank_name, account_title, account_number, iban,
                    branch_name, branch_code, is_default, status
                ) VALUES (
                    :merchant_id, :bank_name, :account_title, :account_number, :iban,
                    :branch_name, :branch_code, :is_default, :status
                )',
                [
                    'merchant_id' => $merchantId,
                    'bank_name' => trim((string) $data['bank_name']),
                    'account_title' => trim((string) $data['account_title']),
                    'account_number' => trim((string) $data['account_number']),
                    'iban' => $iban !== '' ? $iban : null,
                    'branch_name' => $this->nullableTrim($data['branch_name'] ?? null),
                    'branch_code' => $this->nullableTrim($data['branch_code'] ?? null),
                    'is_default' => $isDefault ? 1 : 0,
                    'status' => 'pending',
                ]
            );

            $row = $db->fetchOne('SELECT * FROM merchant_bank_accounts WHERE id = ?', [$id]);
            return $this->formatBankAccount($row);
        });
    }

    /**
     * @throws Throwable
     */
    public function updateBankAccount(int $merchantId, int $id, array $data): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM merchant_bank_accounts WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Bank account not found.', 404);
        }

        $iban = !empty($data['iban'])
            ? strtoupper(preg_replace('/\s+/', '', (string) $data['iban']) ?? '')
            : null;
        $isDefault = isset($data['is_default']) ? (bool) $data['is_default'] : (bool) $existing['is_default'];

        return $this->db->transaction(function (Database $db) use ($merchantId, $id, $data, $iban, $isDefault) {
            if ($isDefault) {
                $db->execute(
                    'UPDATE merchant_bank_accounts SET is_default = 0 WHERE merchant_id = ?',
                    [$merchantId]
                );
            }

            $db->execute(
                'UPDATE merchant_bank_accounts SET
                    bank_name = :bank_name,
                    account_title = :account_title,
                    account_number = :account_number,
                    iban = :iban,
                    branch_name = :branch_name,
                    branch_code = :branch_code,
                    is_default = :is_default
                 WHERE id = :id AND merchant_id = :merchant_id',
                [
                    'bank_name' => trim((string) $data['bank_name']),
                    'account_title' => trim((string) $data['account_title']),
                    'account_number' => trim((string) $data['account_number']),
                    'iban' => $iban !== '' ? $iban : null,
                    'branch_name' => $this->nullableTrim($data['branch_name'] ?? null),
                    'branch_code' => $this->nullableTrim($data['branch_code'] ?? null),
                    'is_default' => $isDefault ? 1 : 0,
                    'id' => $id,
                    'merchant_id' => $merchantId,
                ]
            );

            $row = $db->fetchOne('SELECT * FROM merchant_bank_accounts WHERE id = ?', [$id]);
            return $this->formatBankAccount($row);
        });
    }

    /**
     * @throws Throwable
     */
    public function setDefaultBankAccount(int $merchantId, int $id): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM merchant_bank_accounts WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Bank account not found.', 404);
        }

        if ($existing['status'] === 'inactive') {
            throw new DomainException('Cannot set an inactive bank account as default.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $id) {
            $db->execute(
                'UPDATE merchant_bank_accounts SET is_default = 0 WHERE merchant_id = ?',
                [$merchantId]
            );
            $db->execute(
                'UPDATE merchant_bank_accounts SET is_default = 1 WHERE id = ? AND merchant_id = ?',
                [$id, $merchantId]
            );

            $row = $db->fetchOne('SELECT * FROM merchant_bank_accounts WHERE id = ?', [$id]);
            return $this->formatBankAccount($row);
        });
    }

    /**
     * Soft-deactivate if referenced by settlements, otherwise hard delete.
     */
    public function removeBankAccount(int $merchantId, int $id): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM merchant_bank_accounts WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Bank account not found.', 404);
        }

        $usedInSettlement = $this->db->fetchOne(
            'SELECT id FROM settlements WHERE bank_account_id = ? LIMIT 1',
            [$id]
        );

        if ($usedInSettlement !== null) {
            $this->db->execute(
                "UPDATE merchant_bank_accounts SET status = 'inactive', is_default = 0 WHERE id = ? AND merchant_id = ?",
                [$id, $merchantId]
            );
            $updated = $this->db->fetchOne('SELECT * FROM merchant_bank_accounts WHERE id = ?', [$id]);
            return ['mode' => 'deactivated', 'account' => $this->formatBankAccount($updated)];
        }

        $this->db->execute(
            'DELETE FROM merchant_bank_accounts WHERE id = ? AND merchant_id = ?',
            [$id, $merchantId]
        );

        return ['mode' => 'deleted', 'account' => $this->formatBankAccount($existing)];
    }

    // -------------------------------------------------------------------------
    // COD Collections
    // -------------------------------------------------------------------------

    public function listCodCollections(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $where = ['cc.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['status']) && in_array($filters['status'], self::COD_STATUSES, true)) {
            $where[] = 'cc.status = :status';
            $params['status'] = $filters['status'];
        }

        if (!empty($filters['date_from'])) {
            $where[] = 'DATE(cc.created_at) >= :date_from';
            $params['date_from'] = $filters['date_from'];
        }

        if (!empty($filters['date_to'])) {
            $where[] = 'DATE(cc.created_at) <= :date_to';
            $params['date_to'] = $filters['date_to'];
        }

        if (!empty($filters['search'])) {
            $searchVal = '%' . trim((string) $filters['search']) . '%';
            $where[] = '(s.tracking_number LIKE :s_tn OR s.receiver_name LIKE :s_rn OR s.delivery_city LIKE :s_dc OR cc.courier_reference LIKE :s_cr)';
            $params['s_tn'] = $searchVal;
            $params['s_rn'] = $searchVal;
            $params['s_dc'] = $searchVal;
            $params['s_cr'] = $searchVal;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id
             WHERE {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT
                    cc.*,
                    s.tracking_number,
                    s.order_reference,
                    s.receiver_name,
                    s.delivery_city,
                    s.status AS shipment_status,
                    s.currency,
                    s.created_at AS shipment_created_at
                FROM cod_collections cc
                INNER JOIN shipments s ON s.id = cc.shipment_id
                WHERE {$whereSql}
                ORDER BY cc.created_at DESC, cc.id DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map([$this, 'formatCodCollection'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'collections' => $items,
            'summary' => $this->getCodSummary($merchantId),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    /**
     * Initialize cod_collections rows (and available ledger entries for delivered COD)
     * from actual merchant COD shipments that have not been synced yet.
     *
     * @throws Throwable
     */
    public function syncCodCollectionsFromShipments(int $merchantId): array
    {
        return $this->db->transaction(function (Database $db) use ($merchantId) {
            $shipments = $db->fetchAll(
                "SELECT s.*
                 FROM shipments s
                 LEFT JOIN cod_collections cc ON cc.shipment_id = s.id
                 WHERE s.merchant_id = ?
                   AND s.payment_type = 'cod'
                   AND s.status != 'cancelled'
                   AND cc.id IS NULL
                 ORDER BY s.created_at ASC, s.id ASC",
                [$merchantId]
            );

            $createdCount = 0;
            $collectedCount = 0;

            foreach ($shipments as $s) {
                $isDelivered = $s['status'] === 'delivered';
                $isFailed = in_array($s['status'], ['returned', 'delivery_failed'], true);

                $status = $isDelivered ? 'collected' : ($isFailed ? 'failed' : 'pending');
                $expected = round((float) $s['cod_amount'], 2);
                $collected = $isDelivered ? $expected : 0.00;

                $codId = (int) $db->insert(
                    'INSERT INTO cod_collections (
                        merchant_id, shipment_id, expected_amount, collected_amount,
                        status, collected_at, remarks
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [
                        $merchantId,
                        (int) $s['id'],
                        $expected,
                        $collected,
                        $status,
                        $isDelivered ? $s['updated_at'] : null,
                        'Synced from shipment ' . $s['tracking_number'],
                    ]
                );
                $createdCount++;

                if ($isDelivered && $collected > 0) {
                    $db->insert(
                        'INSERT INTO financial_transactions (
                            merchant_id, shipment_id, cod_collection_id, transaction_reference,
                            transaction_type, direction, amount, currency, status, description, transaction_date
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                        [
                            $merchantId,
                            (int) $s['id'],
                            $codId,
                            $this->generateReference('TXN'),
                            'cod_collection',
                            'credit',
                            $collected,
                            $s['currency'] ?: 'PKR',
                            'available',
                            'COD collected for shipment ' . $s['tracking_number'],
                            $s['updated_at'],
                        ]
                    );
                    $collectedCount++;
                }

                $shippingCharge = round((float) $s['total_charges'], 2);
                if ($shippingCharge > 0 && $isDelivered) {
                    $db->insert(
                        'INSERT INTO financial_transactions (
                            merchant_id, shipment_id, cod_collection_id, transaction_reference,
                            transaction_type, direction, amount, currency, status, description, transaction_date
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                        [
                            $merchantId,
                            (int) $s['id'],
                            $codId,
                            $this->generateReference('TXN'),
                            'shipping_charge',
                            'debit',
                            $shippingCharge,
                            $s['currency'] ?: 'PKR',
                            'available',
                            'Courier charges for shipment ' . $s['tracking_number'],
                            $s['updated_at'],
                        ]
                    );
                }
            }

            return [
                'synced_count' => $createdCount,
                'collected_transactions_created' => $collectedCount,
            ];
        });
    }

    // -------------------------------------------------------------------------
    // Financial Transactions / Ledger
    // -------------------------------------------------------------------------

    public function listTransactions(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        $where = ['ft.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['transaction_type']) && in_array($filters['transaction_type'], self::TRANSACTION_TYPES, true)) {
            $where[] = 'ft.transaction_type = :transaction_type';
            $params['transaction_type'] = $filters['transaction_type'];
        }

        if (!empty($filters['direction']) && in_array($filters['direction'], ['credit', 'debit'], true)) {
            $where[] = 'ft.direction = :direction';
            $params['direction'] = $filters['direction'];
        }

        if (!empty($filters['status']) && in_array($filters['status'], self::TRANSACTION_STATUSES, true)) {
            $where[] = 'ft.status = :status';
            $params['status'] = $filters['status'];
        }

        if (!empty($filters['date_from'])) {
            $where[] = 'DATE(ft.transaction_date) >= :date_from';
            $params['date_from'] = $filters['date_from'];
        }

        if (!empty($filters['date_to'])) {
            $where[] = 'DATE(ft.transaction_date) <= :date_to';
            $params['date_to'] = $filters['date_to'];
        }

        if (!empty($filters['search'])) {
            $searchVal = '%' . trim((string) $filters['search']) . '%';
            $where[] = '(ft.transaction_reference LIKE :s_ref OR ft.description LIKE :s_desc OR ft.external_reference LIKE :s_ext OR s.tracking_number LIKE :s_tn OR st.settlement_reference LIKE :s_st)';
            $params['s_ref'] = $searchVal;
            $params['s_desc'] = $searchVal;
            $params['s_ext'] = $searchVal;
            $params['s_tn'] = $searchVal;
            $params['s_st'] = $searchVal;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM financial_transactions ft
             LEFT JOIN shipments s ON s.id = ft.shipment_id
             LEFT JOIN settlements st ON st.id = ft.settlement_id
             WHERE {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT
                    ft.*,
                    s.tracking_number,
                    st.settlement_reference
                FROM financial_transactions ft
                LEFT JOIN shipments s ON s.id = ft.shipment_id
                LEFT JOIN settlements st ON st.id = ft.settlement_id
                WHERE {$whereSql}
                ORDER BY ft.transaction_date DESC, ft.id DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map([$this, 'formatTransaction'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        $openingBalance = 0.0;
        if (!empty($filters['date_from'])) {
            $openRow = $this->db->fetchOne(
                "SELECT
                    COALESCE(SUM(CASE WHEN direction = 'credit' AND status != 'reversed' THEN amount ELSE 0 END), 0) -
                    COALESCE(SUM(CASE WHEN direction = 'debit' AND status != 'reversed' THEN amount ELSE 0 END), 0) AS opening_balance
                 FROM financial_transactions
                 WHERE merchant_id = ? AND DATE(transaction_date) < ?",
                [$merchantId, $filters['date_from']]
            );
            $openingBalance = round((float) ($openRow['opening_balance'] ?? 0), 2);
        }

        return [
            'transactions' => $items,
            'summary' => array_merge(
                $this->getTransactionSummary($merchantId),
                ['opening_balance' => $openingBalance]
            ),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    /**
     * List unsettled available transactions eligible for a new settlement request.
     */
    public function listSettleableTransactions(int $merchantId): array
    {
        $rows = $this->db->fetchAll(
            "SELECT ft.*, s.tracking_number
             FROM financial_transactions ft
             LEFT JOIN shipments s ON s.id = ft.shipment_id
             LEFT JOIN settlement_items si ON si.financial_transaction_id = ft.id
             WHERE ft.merchant_id = ?
               AND ft.status = 'available'
               AND ft.settlement_id IS NULL
               AND si.id IS NULL
             ORDER BY ft.transaction_date ASC, ft.id ASC",
            [$merchantId]
        );

        return array_map([$this, 'formatTransaction'], $rows);
    }

    // -------------------------------------------------------------------------
    // Settlements
    // -------------------------------------------------------------------------

    public function listSettlements(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $where = ['merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['status']) && in_array($filters['status'], self::SETTLEMENT_STATUSES, true)) {
            $where[] = 'status = :status';
            $params['status'] = $filters['status'];
        }

        if (!empty($filters['date_from'])) {
            $where[] = 'DATE(created_at) >= :date_from';
            $params['date_from'] = $filters['date_from'];
        }

        if (!empty($filters['date_to'])) {
            $where[] = 'DATE(created_at) <= :date_to';
            $params['date_to'] = $filters['date_to'];
        }

        if (!empty($filters['search'])) {
            $searchVal = '%' . trim((string) $filters['search']) . '%';
            $where[] = '(settlement_reference LIKE :s_ref OR payment_reference LIKE :s_pay OR bank_name LIKE :s_bank)';
            $params['s_ref'] = $searchVal;
            $params['s_pay'] = $searchVal;
            $params['s_bank'] = $searchVal;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM settlements WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $sql = "SELECT * FROM settlements
                WHERE {$whereSql}
                ORDER BY created_at DESC, id DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $value) {
            $stmt->bindValue(':' . $key, $value);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $items = array_map([$this, 'formatSettlement'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'settlements' => $items,
            'summary' => $this->getSettlementSummary($merchantId),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function getSettlementByReference(int $merchantId, string $reference): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT * FROM settlements WHERE settlement_reference = ? AND merchant_id = ? LIMIT 1',
            [trim($reference), $merchantId]
        );

        return $row !== null ? $this->loadSettlementDetail($merchantId, $row) : null;
    }

    public function getSettlementById(int $merchantId, int $id): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT * FROM settlements WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        return $row !== null ? $this->loadSettlementDetail($merchantId, $row) : null;
    }

    private function loadSettlementDetail(int $merchantId, array $row): array
    {
        $settlementId = (int) $row['id'];

        $items = $this->db->fetchAll(
            'SELECT
                si.id,
                si.settlement_id,
                si.financial_transaction_id,
                si.amount,
                si.created_at,
                ft.transaction_reference,
                ft.transaction_type,
                ft.direction,
                ft.description,
                ft.transaction_date,
                s.tracking_number,
                s.receiver_name,
                s.delivery_city
             FROM settlement_items si
             INNER JOIN financial_transactions ft ON ft.id = si.financial_transaction_id
             LEFT JOIN shipments s ON s.id = ft.shipment_id
             WHERE si.settlement_id = ? AND ft.merchant_id = ?
             ORDER BY ft.transaction_date ASC, si.id ASC',
            [$settlementId, $merchantId]
        );

        $events = $this->db->fetchAll(
            'SELECT * FROM settlement_events
             WHERE settlement_id = ? AND merchant_id = ?
             ORDER BY created_at DESC, id DESC',
            [$settlementId, $merchantId]
        );

        return [
            'settlement' => $this->formatSettlement($row),
            'items' => array_map(static fn(array $it): array => [
                'id' => (int) $it['id'],
                'settlement_id' => (int) $it['settlement_id'],
                'financial_transaction_id' => (int) $it['financial_transaction_id'],
                'amount' => round((float) $it['amount'], 2),
                'transaction_reference' => $it['transaction_reference'],
                'transaction_type' => $it['transaction_type'],
                'direction' => $it['direction'],
                'description' => $it['description'],
                'transaction_date' => $it['transaction_date'],
                'tracking_number' => $it['tracking_number'],
                'receiver_name' => $it['receiver_name'],
                'delivery_city' => $it['delivery_city'],
                'created_at' => $it['created_at'],
            ], $items),
            'events' => $events,
        ];
    }

    /**
     * @throws Throwable
     */
    public function requestSettlement(int $merchantId, array $data): array
    {
        $bankAccountId = (int) $data['bank_account_id'];
        $bank = $this->db->fetchOne(
            "SELECT * FROM merchant_bank_accounts
             WHERE id = ? AND merchant_id = ? AND status NOT IN ('inactive', 'rejected')
             LIMIT 1",
            [$bankAccountId, $merchantId]
        );

        if ($bank === null) {
            throw new DomainException('Selected bank account is not available for settlements.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $bank, $data) {
            $pdo = $db->pdo();

            $sql = "SELECT ft.*
                    FROM financial_transactions ft
                    LEFT JOIN settlement_items si ON si.financial_transaction_id = ft.id
                    WHERE ft.merchant_id = :merchant_id
                      AND ft.status = 'available'
                      AND ft.settlement_id IS NULL
                      AND si.id IS NULL";

            $params = ['merchant_id' => $merchantId];

            if (!empty($data['transaction_ids']) && is_array($data['transaction_ids'])) {
                $ids = array_values(array_unique(array_map('intval', $data['transaction_ids'])));
                $placeholders = [];
                foreach ($ids as $idx => $tid) {
                    $key = 'tid_' . $idx;
                    $placeholders[] = ':' . $key;
                    $params[$key] = $tid;
                }
                $sql .= ' AND ft.id IN (' . implode(', ', $placeholders) . ')';
            }

            if (!empty($data['period_start'])) {
                $sql .= ' AND DATE(ft.transaction_date) >= :period_start';
                $params['period_start'] = $data['period_start'];
            }

            if (!empty($data['period_end'])) {
                $sql .= ' AND DATE(ft.transaction_date) <= :period_end';
                $params['period_end'] = $data['period_end'];
            }

            $sql .= ' ORDER BY ft.transaction_date ASC, ft.id ASC FOR UPDATE';

            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $transactions = $stmt->fetchAll(PDO::FETCH_ASSOC);

            if (empty($transactions)) {
                throw new DomainException('No available transactions found to include in this settlement.', 422);
            }

            $grossCod = 0.0;
            $shippingCharges = 0.0;
            $otherCharges = 0.0;
            $adjustments = 0.0;
            $shipmentIds = [];
            $minDate = null;
            $maxDate = null;

            foreach ($transactions as $tx) {
                $amount = (float) $tx['amount'];
                $signed = $tx['direction'] === 'credit' ? $amount : -$amount;

                switch ($tx['transaction_type']) {
                    case 'cod_collection':
                        $grossCod += $amount;
                        break;
                    case 'shipping_charge':
                        $shippingCharges += $amount;
                        break;
                    case 'other_charge':
                        $otherCharges += $amount;
                        break;
                    default:
                        $adjustments += $signed;
                        break;
                }

                if ($tx['shipment_id'] !== null) {
                    $shipmentIds[(int) $tx['shipment_id']] = true;
                }

                $d = substr((string) $tx['transaction_date'], 0, 10);
                if ($minDate === null || $d < $minDate) {
                    $minDate = $d;
                }
                if ($maxDate === null || $d > $maxDate) {
                    $maxDate = $d;
                }
            }

            $netPayable = round($grossCod - $shippingCharges - $otherCharges + $adjustments, 2);
            if ($netPayable <= 0) {
                throw new DomainException(
                    'Net payable settlement amount must be greater than zero.',
                    422
                );
            }

            $reference = $this->generateReference('STL');
            $maskedAccount = $this->maskAccountNumber((string) $bank['account_number']);

            $settlementId = (int) $db->insert(
                'INSERT INTO settlements (
                    merchant_id, bank_account_id, settlement_reference, total_shipments,
                    gross_cod_amount, shipping_charges, other_charges, adjustments, net_payable_amount,
                    currency, status, bank_name, account_title, account_number_masked, iban,
                    period_start, period_end, requested_at
                ) VALUES (
                    :merchant_id, :bank_account_id, :settlement_reference, :total_shipments,
                    :gross_cod_amount, :shipping_charges, :other_charges, :adjustments, :net_payable_amount,
                    :currency, :status, :bank_name, :account_title, :account_number_masked, :iban,
                    :period_start, :period_end, NOW()
                )',
                [
                    'merchant_id' => $merchantId,
                    'bank_account_id' => (int) $bank['id'],
                    'settlement_reference' => $reference,
                    'total_shipments' => count($shipmentIds),
                    'gross_cod_amount' => round($grossCod, 2),
                    'shipping_charges' => round($shippingCharges, 2),
                    'other_charges' => round($otherCharges, 2),
                    'adjustments' => round($adjustments, 2),
                    'net_payable_amount' => $netPayable,
                    'currency' => 'PKR',
                    'status' => 'pending',
                    'bank_name' => $bank['bank_name'],
                    'account_title' => $bank['account_title'],
                    'account_number_masked' => $maskedAccount,
                    'iban' => $bank['iban'],
                    'period_start' => $data['period_start'] ?? $minDate,
                    'period_end' => $data['period_end'] ?? $maxDate,
                ]
            );

            foreach ($transactions as $tx) {
                $db->insert(
                    'INSERT INTO settlement_items (settlement_id, financial_transaction_id, amount)
                     VALUES (?, ?, ?)',
                    [
                        $settlementId,
                        (int) $tx['id'],
                        round((float) $tx['amount'], 2),
                    ]
                );

                $db->execute(
                    "UPDATE financial_transactions SET settlement_id = ?, status = 'settled' WHERE id = ? AND merchant_id = ?",
                    [$settlementId, (int) $tx['id'], $merchantId]
                );
            }

            $this->recordSettlementEvent(
                $db,
                $settlementId,
                $merchantId,
                'settlement_requested',
                sprintf(
                    'Settlement %s requested for %s %.2f (%d transaction(s)).',
                    $reference,
                    'PKR',
                    $netPayable,
                    count($transactions)
                ),
                null,
                'pending',
                'merchant'
            );

            $created = $db->fetchOne('SELECT * FROM settlements WHERE id = ?', [$settlementId]);
            return $this->loadSettlementDetail($merchantId, $created);
        });
    }

    /**
     * @throws Throwable
     */
    public function cancelSettlement(int $merchantId, int $id, ?string $reason = null): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM settlements WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Settlement not found.', 404);
        }

        if ($existing['status'] !== 'pending') {
            throw new DomainException('Only pending settlements can be cancelled.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $id, $existing, $reason) {
            $db->execute(
                "UPDATE financial_transactions
                 SET settlement_id = NULL, status = 'available'
                 WHERE settlement_id = ? AND merchant_id = ?",
                [$id, $merchantId]
            );

            $db->execute('DELETE FROM settlement_items WHERE settlement_id = ?', [$id]);

            $db->execute(
                "UPDATE settlements SET status = 'cancelled', failure_reason = ? WHERE id = ? AND merchant_id = ?",
                [$this->nullableTrim($reason), $id, $merchantId]
            );

            $desc = "Settlement {$existing['settlement_reference']} cancelled by merchant. Linked transactions returned to available balance.";
            if ($reason !== null && trim($reason) !== '') {
                $desc .= ' Reason: ' . trim($reason);
            }

            $this->recordSettlementEvent(
                $db,
                $id,
                $merchantId,
                'settlement_cancelled',
                $desc,
                'pending',
                'cancelled',
                'merchant'
            );

            $updated = $db->fetchOne('SELECT * FROM settlements WHERE id = ?', [$id]);
            return $this->formatSettlement($updated);
        });
    }

    // -------------------------------------------------------------------------
    // Summary helpers
    // -------------------------------------------------------------------------

    private function getCodSummary(int $merchantId): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_count,
                COALESCE(SUM(expected_amount), 0) AS total_expected,
                COALESCE(SUM(collected_amount), 0) AS total_collected,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN expected_amount ELSE 0 END), 0) AS pending_amount,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
                COALESCE(SUM(CASE WHEN status = 'collected' THEN 1 ELSE 0 END), 0) AS collected_count,
                COALESCE(SUM(CASE WHEN status = 'partially_collected' THEN 1 ELSE 0 END), 0) AS partially_collected_count,
                COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_count,
                COALESCE(SUM(CASE WHEN status = 'reversed' THEN 1 ELSE 0 END), 0) AS reversed_count
             FROM cod_collections
             WHERE merchant_id = ?",
            [$merchantId]
        );

        $unsyncedRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS cnt
             FROM shipments s
             LEFT JOIN cod_collections cc ON cc.shipment_id = s.id
             WHERE s.merchant_id = ?
               AND s.payment_type = 'cod'
               AND s.status != 'cancelled'
               AND cc.id IS NULL",
            [$merchantId]
        );

        return [
            'total_count' => (int) ($row['total_count'] ?? 0),
            'total_expected' => round((float) ($row['total_expected'] ?? 0), 2),
            'total_collected' => round((float) ($row['total_collected'] ?? 0), 2),
            'pending_amount' => round((float) ($row['pending_amount'] ?? 0), 2),
            'pending_count' => (int) ($row['pending_count'] ?? 0),
            'collected_count' => (int) ($row['collected_count'] ?? 0),
            'partially_collected_count' => (int) ($row['partially_collected_count'] ?? 0),
            'failed_count' => (int) ($row['failed_count'] ?? 0),
            'reversed_count' => (int) ($row['reversed_count'] ?? 0),
            'unsynced_cod_shipments' => (int) ($unsyncedRow['cnt'] ?? 0),
        ];
    }

    private function getTransactionSummary(int $merchantId): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COALESCE(SUM(CASE WHEN direction = 'credit' AND status != 'reversed' THEN amount ELSE 0 END), 0) AS total_credits,
                COALESCE(SUM(CASE WHEN direction = 'debit' AND status != 'reversed' THEN amount ELSE 0 END), 0) AS total_debits,
                COALESCE(SUM(CASE WHEN status = 'available' AND direction = 'credit' THEN amount WHEN status = 'available' AND direction = 'debit' THEN -amount ELSE 0 END), 0) AS available_balance,
                COALESCE(SUM(CASE WHEN status = 'pending' AND direction = 'credit' THEN amount WHEN status = 'pending' AND direction = 'debit' THEN -amount ELSE 0 END), 0) AS pending_balance,
                COALESCE(SUM(CASE WHEN status = 'settled' AND direction = 'credit' THEN amount WHEN status = 'settled' AND direction = 'debit' THEN -amount ELSE 0 END), 0) AS settled_balance,
                COALESCE(SUM(CASE WHEN transaction_type = 'shipping_charge' AND status != 'reversed' THEN amount ELSE 0 END), 0) AS total_shipping_charges,
                COALESCE(SUM(CASE WHEN transaction_type = 'other_charge' AND status != 'reversed' THEN amount ELSE 0 END), 0) AS total_other_charges
             FROM financial_transactions
             WHERE merchant_id = ?",
            [$merchantId]
        );

        return [
            'total_credits' => round((float) ($row['total_credits'] ?? 0), 2),
            'total_debits' => round((float) ($row['total_debits'] ?? 0), 2),
            'available_balance' => round((float) ($row['available_balance'] ?? 0), 2),
            'pending_balance' => round((float) ($row['pending_balance'] ?? 0), 2),
            'settled_balance' => round((float) ($row['settled_balance'] ?? 0), 2),
            'total_shipping_charges' => round((float) ($row['total_shipping_charges'] ?? 0), 2),
            'total_other_charges' => round((float) ($row['total_other_charges'] ?? 0), 2),
        ];
    }

    private function getSettlementSummary(int $merchantId): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_count,
                COALESCE(SUM(CASE WHEN status = 'paid' THEN net_payable_amount ELSE 0 END), 0) AS total_paid,
                COALESCE(SUM(CASE WHEN status = 'paid' AND YEAR(COALESCE(paid_at, updated_at)) = YEAR(CURDATE()) AND MONTH(COALESCE(paid_at, updated_at)) = MONTH(CURDATE()) THEN net_payable_amount ELSE 0 END), 0) AS paid_this_month,
                COALESCE(SUM(CASE WHEN status IN ('pending', 'processing') THEN net_payable_amount ELSE 0 END), 0) AS pending_amount,
                COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
                COALESCE(SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END), 0) AS processing_count,
                COALESCE(SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END), 0) AS paid_count,
                COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_count,
                COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_count
             FROM settlements
             WHERE merchant_id = ?",
            [$merchantId]
        );

        $lastPayout = $this->db->fetchOne(
            "SELECT settlement_reference, net_payable_amount, currency, paid_at, bank_name, account_number_masked
             FROM settlements
             WHERE merchant_id = ? AND status = 'paid'
             ORDER BY paid_at DESC, id DESC
             LIMIT 1",
            [$merchantId]
        );

        return [
            'total_count' => (int) ($row['total_count'] ?? 0),
            'total_paid' => round((float) ($row['total_paid'] ?? 0), 2),
            'paid_this_month' => round((float) ($row['paid_this_month'] ?? 0), 2),
            'pending_amount' => round((float) ($row['pending_amount'] ?? 0), 2),
            'pending_count' => (int) ($row['pending_count'] ?? 0),
            'processing_count' => (int) ($row['processing_count'] ?? 0),
            'paid_count' => (int) ($row['paid_count'] ?? 0),
            'failed_count' => (int) ($row['failed_count'] ?? 0),
            'cancelled_count' => (int) ($row['cancelled_count'] ?? 0),
            'last_payout' => $lastPayout !== null ? [
                'settlement_reference' => $lastPayout['settlement_reference'],
                'net_payable_amount' => round((float) $lastPayout['net_payable_amount'], 2),
                'currency' => $lastPayout['currency'],
                'paid_at' => $lastPayout['paid_at'],
                'bank_name' => $lastPayout['bank_name'],
                'account_number_masked' => $lastPayout['account_number_masked'],
            ] : null,
        ];
    }

    private function recordSettlementEvent(
        Database $db,
        int $settlementId,
        int $merchantId,
        string $eventType,
        string $description,
        ?string $oldStatus,
        ?string $newStatus,
        string $source = 'merchant'
    ): void {
        $db->insert(
            'INSERT INTO settlement_events (
                settlement_id, merchant_id, event_type, description, old_status, new_status, event_source
            ) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$settlementId, $merchantId, $eventType, $description, $oldStatus, $newStatus, $source]
        );
    }

    private function formatBankAccount(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'bank_name' => $row['bank_name'],
            'account_title' => $row['account_title'],
            'account_number_masked' => $this->maskAccountNumber((string) $row['account_number']),
            'iban_masked' => !empty($row['iban']) ? $this->maskAccountNumber((string) $row['iban']) : null,
            'branch_name' => $row['branch_name'],
            'branch_code' => $row['branch_code'],
            'is_default' => (bool) $row['is_default'],
            'status' => $row['status'],
            'verified_at' => $row['verified_at'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }

    private function formatCodCollection(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'shipment_id' => (int) $row['shipment_id'],
            'tracking_number' => $row['tracking_number'] ?? null,
            'order_reference' => $row['order_reference'] ?? null,
            'receiver_name' => $row['receiver_name'] ?? null,
            'delivery_city' => $row['delivery_city'] ?? null,
            'shipment_status' => $row['shipment_status'] ?? null,
            'expected_amount' => round((float) $row['expected_amount'], 2),
            'collected_amount' => round((float) $row['collected_amount'], 2),
            'currency' => $row['currency'] ?? 'PKR',
            'status' => $row['status'],
            'courier_reference' => $row['courier_reference'],
            'collected_at' => $row['collected_at'],
            'verified_at' => $row['verified_at'],
            'remarks' => $row['remarks'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }

    private function formatTransaction(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'shipment_id' => $row['shipment_id'] !== null ? (int) $row['shipment_id'] : null,
            'tracking_number' => $row['tracking_number'] ?? null,
            'cod_collection_id' => $row['cod_collection_id'] !== null ? (int) $row['cod_collection_id'] : null,
            'settlement_id' => $row['settlement_id'] !== null ? (int) $row['settlement_id'] : null,
            'settlement_reference' => $row['settlement_reference'] ?? null,
            'transaction_reference' => $row['transaction_reference'],
            'transaction_type' => $row['transaction_type'],
            'direction' => $row['direction'],
            'amount' => round((float) $row['amount'], 2),
            'currency' => $row['currency'] ?? 'PKR',
            'status' => $row['status'],
            'description' => $row['description'],
            'external_reference' => $row['external_reference'],
            'transaction_date' => $row['transaction_date'],
            'created_at' => $row['created_at'],
        ];
    }

    private function formatSettlement(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'bank_account_id' => $row['bank_account_id'] !== null ? (int) $row['bank_account_id'] : null,
            'settlement_reference' => $row['settlement_reference'],
            'total_shipments' => (int) $row['total_shipments'],
            'gross_cod_amount' => round((float) $row['gross_cod_amount'], 2),
            'shipping_charges' => round((float) $row['shipping_charges'], 2),
            'other_charges' => round((float) $row['other_charges'], 2),
            'adjustments' => round((float) $row['adjustments'], 2),
            'net_payable_amount' => round((float) $row['net_payable_amount'], 2),
            'currency' => $row['currency'] ?? 'PKR',
            'status' => $row['status'],
            'bank_name' => $row['bank_name'],
            'account_title' => $row['account_title'],
            'account_number_masked' => $row['account_number_masked'],
            'iban' => $row['iban'],
            'payment_reference' => $row['payment_reference'],
            'failure_reason' => $row['failure_reason'],
            'period_start' => $row['period_start'],
            'period_end' => $row['period_end'],
            'requested_at' => $row['requested_at'],
            'processed_at' => $row['processed_at'],
            'paid_at' => $row['paid_at'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }

    private function maskAccountNumber(string $number): string
    {
        $clean = trim($number);
        $len = strlen($clean);
        if ($len <= 4) {
            return str_repeat('*', max(0, $len));
        }
        return str_repeat('*', min(8, $len - 4)) . substr($clean, -4);
    }

    private function generateReference(string $prefix): string
    {
        return sprintf('%s-%s-%s', $prefix, date('Ymd'), strtoupper(bin2hex(random_bytes(3))));
    }

    private function nullableTrim(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim((string) $value);
        return $trimmed === '' ? null : $trimmed;
    }
}
