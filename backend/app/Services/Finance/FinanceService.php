<?php

declare(strict_types=1);

namespace Service\Finance;

use Database;
use DomainException;
use PDO;
use Service\Notification\NotificationService;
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

        if ((string) $existing['status'] === 'verified') {
            throw new DomainException(
                'Verified bank account details cannot be modified directly. Please submit a Bank / IBAN change request from Profile → Change Requests.',
                403
            );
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
            $where[] = '(s.tracking_number LIKE :s_tn OR s.order_reference LIKE :s_or OR s.receiver_name LIKE :s_rn OR s.delivery_city LIKE :s_dc OR cc.courier_reference LIKE :s_cr)';
            $params['s_tn'] = $searchVal;
            $params['s_or'] = $searchVal;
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
                    s.total_charges,
                    s.shipping_charges,
                    s.fuel_charges,
                    s.other_charges,
                    s.created_at AS shipment_created_at,
                    (SELECT MIN(se.event_time)
                     FROM shipment_events se
                     WHERE se.shipment_id = s.id AND se.merchant_id = s.merchant_id AND se.status = 'delivered'
                    ) AS shipment_delivered_at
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
     * Fetch a single COD collection record strictly scoped to the authenticated merchant,
     * including shipment delivery timestamp and linked ledger transactions.
     */
    public function getCodCollectionById(int $merchantId, int $id): ?array
    {
        $row = $this->db->fetchOne(
            "SELECT
                cc.*,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.delivery_city,
                s.status AS shipment_status,
                s.currency,
                s.total_charges,
                s.shipping_charges,
                s.fuel_charges,
                s.other_charges,
                s.created_at AS shipment_created_at,
                (SELECT MIN(se.event_time)
                 FROM shipment_events se
                 WHERE se.shipment_id = s.id AND se.merchant_id = s.merchant_id AND se.status = 'delivered'
                ) AS shipment_delivered_at
             FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id
             WHERE cc.id = ? AND cc.merchant_id = ?
             LIMIT 1",
            [$id, $merchantId]
        );

        if ($row === null) {
            return null;
        }

        $transactions = $this->db->fetchAll(
            'SELECT ft.*, s.tracking_number, st.settlement_reference
             FROM financial_transactions ft
             LEFT JOIN shipments s ON s.id = ft.shipment_id
             LEFT JOIN settlements st ON st.id = ft.settlement_id
             WHERE ft.cod_collection_id = ? AND ft.merchant_id = ?
             ORDER BY ft.transaction_date ASC, ft.id ASC',
            [$id, $merchantId]
        );

        return [
            'collection' => $this->formatCodCollection($row),
            'transactions' => array_map([$this, 'formatTransaction'], $transactions),
        ];
    }

    /**
     * Initialize pending cod_collections rows from merchant COD shipments that do not yet
     * have a collection record.
     *
     * IMPORTANT: Delivered shipment status NEVER automatically marks COD as collected
     * or creates available financial transactions. Collection confirmation must occur
     * independently through trusted courier/backend operations.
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

            foreach ($shipments as $s) {
                $expectedMinor = $this->toMinor($s['cod_amount']);

                $db->insert(
                    'INSERT INTO cod_collections (
                        merchant_id, shipment_id, expected_amount, collected_amount,
                        status, collected_at, remarks
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [
                        $merchantId,
                        (int) $s['id'],
                        $this->fromMinor($expectedMinor),
                        '0.00',
                        'pending',
                        null,
                        'Initialized as pending from shipment ' . $s['tracking_number'],
                    ]
                );
                $createdCount++;
            }

            return [
                'synced_count' => $createdCount,
                'collected_transactions_created' => 0,
            ];
        });
    }

    /**
     * TRUSTED BACKEND OPERATION ONLY — Do NOT expose directly to merchant HTTP routes.
     * Confirm full or partial COD collection for a shipment and atomically post immutable
     * ledger entries (`cod_collection` credit, `shipping_charge` debit, `other_charge` debit).
     *
     * @throws Throwable
     */
    public function confirmCodCollection(
        int $codCollectionId,
        string|int|float $collectedAmount,
        ?string $courierReference = null,
        ?string $remarks = null,
        ?string $collectedAt = null
    ): array {
        $collectedMinor = $this->toMinor($collectedAmount);
        if ($collectedMinor <= 0) {
            throw new DomainException('Collected amount must be greater than zero.', 422);
        }

        return $this->db->transaction(function (Database $db) use (
            $codCollectionId,
            $collectedMinor,
            $courierReference,
            $remarks,
            $collectedAt
        ) {
            $cc = $db->fetchOne(
                'SELECT cc.*, s.tracking_number, s.currency, s.shipping_charges, s.fuel_charges, s.other_charges, s.total_charges
                 FROM cod_collections cc
                 INNER JOIN shipments s ON s.id = cc.shipment_id
                 WHERE cc.id = ?
                 FOR UPDATE',
                [$codCollectionId]
            );

            if ($cc === null) {
                throw new DomainException('COD collection record not found.', 404);
            }

            if (in_array((string) $cc['status'], ['collected', 'reversed'], true)) {
                throw new DomainException(
                    "COD collection is already {$cc['status']} and cannot be confirmed again.",
                    422
                );
            }

            if ((string) $cc['status'] === 'failed') {
                throw new DomainException(
                    'Cannot confirm a failed COD collection directly.',
                    422
                );
            }

            $expectedMinor = $this->toMinor($cc['expected_amount']);
            $alreadyCollectedMinor = $this->toMinor($cc['collected_amount']);
            $newTotalCollectedMinor = $alreadyCollectedMinor + $collectedMinor;

            if ($newTotalCollectedMinor > $expectedMinor) {
                throw new DomainException(
                    sprintf(
                        'Collected amount (%s) exceeds expected COD amount (%s).',
                        $this->fromMinor($newTotalCollectedMinor),
                        $this->fromMinor($expectedMinor)
                    ),
                    422
                );
            }

            $newStatus = $newTotalCollectedMinor === $expectedMinor
                ? 'collected'
                : 'partially_collected';
            $timestamp = $collectedAt ?? date('Y-m-d H:i:s');
            $merchantId = (int) $cc['merchant_id'];
            $shipmentId = (int) $cc['shipment_id'];
            $currency = !empty($cc['currency']) ? (string) $cc['currency'] : 'PKR';

            $db->execute(
                'UPDATE cod_collections
                 SET collected_amount = ?,
                     status = ?,
                     courier_reference = COALESCE(?, courier_reference),
                     collected_at = ?,
                     verified_at = NOW(),
                     remarks = COALESCE(?, remarks)
                 WHERE id = ?',
                [
                    $this->fromMinor($newTotalCollectedMinor),
                    $newStatus,
                    $this->nullableTrim($courierReference),
                    $timestamp,
                    $this->nullableTrim($remarks),
                    $codCollectionId,
                ]
            );

            // Prevent duplicate COD credit for the exact same collection confirmation
            $creditRef = $this->generateReference('TXN');
            $db->insert(
                'INSERT INTO financial_transactions (
                    merchant_id, shipment_id, cod_collection_id, transaction_reference,
                    transaction_type, direction, amount, currency, status, description,
                    external_reference, transaction_date
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $merchantId,
                    $shipmentId,
                    $codCollectionId,
                    $creditRef,
                    'cod_collection',
                    'credit',
                    $this->fromMinor($collectedMinor),
                    $currency,
                    'available',
                    sprintf(
                        'COD %s for shipment %s',
                        $newStatus === 'collected' ? 'collected' : 'partially collected',
                        $cc['tracking_number']
                    ),
                    $this->nullableTrim($courierReference),
                    $timestamp,
                ]
            );

            // Post shipping & other charge debits ONCE per COD collection (never duplicate on 2nd partial collection)
            $existingShippingDebit = $db->fetchOne(
                "SELECT id FROM financial_transactions
                 WHERE cod_collection_id = ? AND transaction_type = 'shipping_charge'
                 LIMIT 1",
                [$codCollectionId]
            );
            $shippingMinor = $this->toMinor($cc['shipping_charges']) + $this->toMinor($cc['fuel_charges']);
            $otherMinor = $this->toMinor($cc['other_charges']);

            if ($existingShippingDebit === null && $shippingMinor > 0) {
                $db->insert(
                    'INSERT INTO financial_transactions (
                        merchant_id, shipment_id, cod_collection_id, transaction_reference,
                        transaction_type, direction, amount, currency, status, description,
                        external_reference, transaction_date
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    [
                        $merchantId,
                        $shipmentId,
                        $codCollectionId,
                        $this->generateReference('TXN'),
                        'shipping_charge',
                        'debit',
                        $this->fromMinor($shippingMinor),
                        $currency,
                        'available',
                        'Shipping charges for shipment ' . $cc['tracking_number'],
                        $this->nullableTrim($courierReference),
                        $timestamp,
                    ]
                );
            }

            $existingOtherDebit = $db->fetchOne(
                "SELECT id FROM financial_transactions
                 WHERE cod_collection_id = ? AND transaction_type = 'other_charge'
                 LIMIT 1",
                [$codCollectionId]
            );
            if ($existingOtherDebit === null && $otherMinor > 0) {
                $db->insert(
                    'INSERT INTO financial_transactions (
                        merchant_id, shipment_id, cod_collection_id, transaction_reference,
                        transaction_type, direction, amount, currency, status, description,
                        external_reference, transaction_date
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    [
                        $merchantId,
                        $shipmentId,
                        $codCollectionId,
                        $this->generateReference('TXN'),
                        'other_charge',
                        'debit',
                        $this->fromMinor($otherMinor),
                        $currency,
                        'available',
                        'Other charges for shipment ' . $cc['tracking_number'],
                        $this->nullableTrim($courierReference),
                        $timestamp,
                    ]
                );
            }

            $collectedAmountFormatted = $this->fromMinor($collectedMinor);
            $notifType = match ($status) {
                'collected' => 'cod.collected',
                'partially_collected' => 'cod.partially_collected',
                'failed' => 'cod.failed',
                default => null,
            };
            if ($notifType !== null) {
                $notifTitle = match ($status) {
                    'collected' => 'COD Collected',
                    'partially_collected' => 'COD Partially Collected',
                    'failed' => 'COD Collection Failed',
                };
                $notifMessage = match ($status) {
                    'collected' => "COD of {$currency} {$collectedAmountFormatted} has been confirmed for shipment {$cc['tracking_number']}.",
                    'partially_collected' => "Partial COD of {$currency} {$collectedAmountFormatted} has been recorded for shipment {$cc['tracking_number']}.",
                    'failed' => "COD collection failed for shipment {$cc['tracking_number']}.",
                };
                (new NotificationService($db))->createSafe(
                    merchantId: $merchantId,
                    type: $notifType,
                    title: $notifTitle,
                    message: $notifMessage,
                    data: [
                        'cod_collection_id' => $codCollectionId,
                        'shipment_id' => $shipmentId,
                        'tracking_number' => $cc['tracking_number'],
                        'amount' => $collectedAmountFormatted,
                        'currency' => $currency,
                        'status' => $status,
                    ],
                    actionUrl: '/finance/cod-collections',
                    dedupeKey: "cod:{$codCollectionId}:{$notifType}",
                    db: $db
                );
            }

            return $this->getCodCollectionById($merchantId, $codCollectionId);
        });
    }

    /**
     * TRUSTED BACKEND OPERATION ONLY — Do NOT expose directly to merchant HTTP routes.
     * Reverse a confirmed COD collection using immutable offsetting reversal entries.
     *
     * @throws Throwable
     */
    public function reverseCodCollection(int $codCollectionId, string $remarks): array
    {
        return $this->db->transaction(function (Database $db) use ($codCollectionId, $remarks) {
            $cc = $db->fetchOne(
                'SELECT cc.*, s.tracking_number, s.currency
                 FROM cod_collections cc
                 INNER JOIN shipments s ON s.id = cc.shipment_id
                 WHERE cc.id = ?
                 FOR UPDATE',
                [$codCollectionId]
            );

            if ($cc === null) {
                throw new DomainException('COD collection record not found.', 404);
            }

            if (!in_array((string) $cc['status'], ['collected', 'partially_collected'], true)) {
                throw new DomainException('Only collected or partially collected COD records can be reversed.', 422);
            }

            $merchantId = (int) $cc['merchant_id'];
            $shipmentId = (int) $cc['shipment_id'];
            $currency = !empty($cc['currency']) ? (string) $cc['currency'] : 'PKR';

            $settledTx = $db->fetchOne(
                "SELECT id FROM financial_transactions
                 WHERE cod_collection_id = ? AND status = 'settled'
                 LIMIT 1",
                [$codCollectionId]
            );
            if ($settledTx !== null) {
                throw new DomainException('Cannot reverse a COD collection whose transactions are already settled.', 422);
            }

            $originalTxs = $db->fetchAll(
                "SELECT * FROM financial_transactions
                 WHERE cod_collection_id = ? AND status = 'available' AND transaction_type != 'reversal'",
                [$codCollectionId]
            );

            foreach ($originalTxs as $tx) {
                $offsetDirection = $tx['direction'] === 'credit' ? 'debit' : 'credit';
                $db->insert(
                    'INSERT INTO financial_transactions (
                        merchant_id, shipment_id, cod_collection_id, transaction_reference,
                        transaction_type, direction, amount, currency, status, description,
                        external_reference, transaction_date
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())',
                    [
                        $merchantId,
                        $shipmentId,
                        $codCollectionId,
                        $this->generateReference('REV'),
                        'reversal',
                        $offsetDirection,
                        $this->fromMinor($this->toMinor($tx['amount'])),
                        $currency,
                        'reversed',
                        'Reversal of ' . $tx['transaction_reference'] . ': ' . trim($remarks),
                        $tx['transaction_reference'],
                    ]
                );

                $db->execute(
                    "UPDATE financial_transactions SET status = 'reversed' WHERE id = ?",
                    [(int) $tx['id']]
                );
            }

            $db->execute(
                "UPDATE cod_collections SET status = 'reversed', remarks = ? WHERE id = ?",
                [trim($remarks), $codCollectionId]
            );

            (new NotificationService($db))->createSafe(
                merchantId: $merchantId,
                type: 'cod.reversed',
                title: 'COD Collection Reversed',
                message: "COD collection for shipment {$cc['tracking_number']} has been reversed.",
                data: [
                    'cod_collection_id' => $codCollectionId,
                    'shipment_id' => $shipmentId,
                    'tracking_number' => $cc['tracking_number'],
                    'remarks' => trim($remarks),
                ],
                actionUrl: '/finance/cod-collections',
                dedupeKey: "cod:{$codCollectionId}:cod.reversed",
                db: $db
            );

            return $this->getCodCollectionById($merchantId, $codCollectionId);
        });
    }

    /**
     * TRUSTED BACKEND OPERATION ONLY — Do NOT expose directly to merchant HTTP routes.
     * Transition a settlement through processing, paid, or failed states.
     *
     * @throws Throwable
     */
    public function updateSettlementStatus(
        int $settlementId,
        string $newStatus,
        ?string $paymentReference = null,
        ?string $failureReason = null,
        string $source = 'staff'
    ): array {
        $allowedTransitions = [
            'pending' => ['processing', 'failed'],
            'processing' => ['paid', 'failed'],
        ];

        return $this->db->transaction(function (Database $db) use (
            $settlementId,
            $newStatus,
            $paymentReference,
            $failureReason,
            $source,
            $allowedTransitions
        ) {
            $settlement = $db->fetchOne(
                'SELECT * FROM settlements WHERE id = ? FOR UPDATE',
                [$settlementId]
            );

            if ($settlement === null) {
                throw new DomainException('Settlement not found.', 404);
            }

            $currentStatus = (string) $settlement['status'];
            $allowed = $allowedTransitions[$currentStatus] ?? [];
            if (!in_array($newStatus, $allowed, true)) {
                throw new DomainException(
                    "Invalid settlement status transition from '{$currentStatus}' to '{$newStatus}'.",
                    422
                );
            }

            $merchantId = (int) $settlement['merchant_id'];
            $netFormatted = $this->fromMinor($this->toMinor($settlement['net_payable'] ?? $settlement['amount'] ?? 0));
            $settlementRef = (string) $settlement['settlement_reference'];
            $settlementUrl = '/finance/settlements/' . rawurlencode($settlementRef);
            $notifService = new NotificationService($db);

            if ($newStatus === 'processing') {
                $db->execute(
                    "UPDATE settlements SET status = 'processing', processed_at = NOW() WHERE id = ?",
                    [$settlementId]
                );
                $this->recordSettlementEvent(
                    $db,
                    $settlementId,
                    $merchantId,
                    'settlement_processing',
                    "Settlement {$settlementRef} moved to processing.",
                    $currentStatus,
                    'processing',
                    $source
                );
                $notifService->createSafe(
                    merchantId: $merchantId,
                    type: 'cod.settlement_processing',
                    title: 'COD Settlement Processing',
                    message: "Your settlement {$settlementRef} of PKR {$netFormatted} is now being processed.",
                    data: ['settlement_id' => $settlementId, 'reference' => $settlementRef, 'amount' => $netFormatted],
                    actionUrl: $settlementUrl,
                    dedupeKey: "settlement:{$settlementId}:cod.settlement_processing",
                    db: $db
                );
            } elseif ($newStatus === 'paid') {
                $db->execute(
                    "UPDATE settlements SET status = 'paid', payment_reference = ?, paid_at = NOW(), processed_at = COALESCE(processed_at, NOW()) WHERE id = ?",
                    [$this->nullableTrim($paymentReference), $settlementId]
                );
                $this->recordSettlementEvent(
                    $db,
                    $settlementId,
                    $merchantId,
                    'settlement_paid',
                    "Settlement {$settlementRef} marked as paid."
                        . ($paymentReference ? " Ref: {$paymentReference}" : ''),
                    $currentStatus,
                    'paid',
                    $source
                );
                $notifService->createSafe(
                    merchantId: $merchantId,
                    type: 'cod.settlement_completed',
                    title: 'COD Settlement Completed',
                    message: "Your COD settlement of PKR {$netFormatted} ({$settlementRef}) has been successfully completed.",
                    data: ['settlement_id' => $settlementId, 'reference' => $settlementRef, 'amount' => $netFormatted, 'payment_reference' => $this->nullableTrim($paymentReference)],
                    actionUrl: $settlementUrl,
                    dedupeKey: "settlement:{$settlementId}:cod.settlement_completed",
                    db: $db
                );
            } elseif ($newStatus === 'failed') {
                // Return linked transactions to available so they are never stuck as settled
                $db->execute(
                    "UPDATE financial_transactions
                     SET settlement_id = NULL, status = 'available'
                     WHERE settlement_id = ? AND merchant_id = ?",
                    [$settlementId, $merchantId]
                );
                $db->execute('DELETE FROM settlement_items WHERE settlement_id = ?', [$settlementId]);
                $db->execute(
                    "UPDATE settlements SET status = 'failed', failure_reason = ? WHERE id = ?",
                    [$this->nullableTrim($failureReason), $settlementId]
                );
                $this->recordSettlementEvent(
                    $db,
                    $settlementId,
                    $merchantId,
                    'settlement_failed',
                    "Settlement {$settlementRef} failed."
                        . ($failureReason ? " Reason: {$failureReason}" : '')
                        . ' Linked transactions returned to available balance.',
                    $currentStatus,
                    'failed',
                    $source
                );
                $notifService->createSafe(
                    merchantId: $merchantId,
                    type: 'cod.settlement_failed',
                    title: 'COD Settlement Failed',
                    message: "Your settlement {$settlementRef} of PKR {$netFormatted} could not be processed. Linked funds have been returned to your available balance.",
                    data: ['settlement_id' => $settlementId, 'reference' => $settlementRef, 'amount' => $netFormatted, 'failure_reason' => $this->nullableTrim($failureReason)],
                    actionUrl: $settlementUrl,
                    dedupeKey: "settlement:{$settlementId}:cod.settlement_failed",
                    db: $db
                );
            }

            $updated = $db->fetchOne('SELECT * FROM settlements WHERE id = ?', [$settlementId]);
            return $this->loadSettlementDetail($merchantId, $updated);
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
            "SELECT ft.*, s.tracking_number, s.order_reference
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

    /**
     * Backend-calculated settlement preview for a merchant and optional date range.
     * Uses exact integer-paisa math and returns shipment-grouped rows for display.
     */
    public function previewSettlement(int $merchantId, array $filters = []): array
    {
        $sql = "SELECT ft.*, s.tracking_number, s.order_reference
                FROM financial_transactions ft
                LEFT JOIN shipments s ON s.id = ft.shipment_id
                LEFT JOIN settlement_items si ON si.financial_transaction_id = ft.id
                WHERE ft.merchant_id = :merchant_id
                  AND ft.status = 'available'
                  AND ft.settlement_id IS NULL
                  AND si.id IS NULL";

        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['period_start'])) {
            $sql .= ' AND DATE(ft.transaction_date) >= :period_start';
            $params['period_start'] = $filters['period_start'];
        }

        if (!empty($filters['period_end'])) {
            $sql .= ' AND DATE(ft.transaction_date) <= :period_end';
            $params['period_end'] = $filters['period_end'];
        }

        $sql .= ' ORDER BY ft.transaction_date ASC, ft.id ASC';

        $rows = $this->db->fetchAll($sql, $params);

        $grossCodMinor = 0;
        $shippingMinor = 0;
        $otherMinor = 0;
        $adjustmentsMinor = 0;
        $grouped = [];

        foreach ($rows as $tx) {
            $amountMinor = $this->toMinor($tx['amount']);
            $signedMinor = $tx['direction'] === 'credit' ? $amountMinor : -$amountMinor;

            $groupKey = $tx['shipment_id'] !== null
                ? 'ship_' . $tx['shipment_id']
                : 'tx_' . $tx['id'];

            if (!isset($grouped[$groupKey])) {
                $grouped[$groupKey] = [
                    'shipment_id' => $tx['shipment_id'] !== null ? (int) $tx['shipment_id'] : null,
                    'tracking_number' => $tx['tracking_number'] ?? null,
                    'order_reference' => $tx['order_reference'] ?? null,
                    'transaction_date' => substr((string) $tx['transaction_date'], 0, 10),
                    'cod_minor' => 0,
                    'shipping_minor' => 0,
                    'other_minor' => 0,
                    'adjustment_minor' => 0,
                    'net_minor' => 0,
                    'transaction_ids' => [],
                ];
            }

            switch ($tx['transaction_type']) {
                case 'cod_collection':
                    $grossCodMinor += $amountMinor;
                    $grouped[$groupKey]['cod_minor'] += $amountMinor;
                    break;
                case 'shipping_charge':
                    $shippingMinor += $amountMinor;
                    $grouped[$groupKey]['shipping_minor'] += $amountMinor;
                    break;
                case 'other_charge':
                    $otherMinor += $amountMinor;
                    $grouped[$groupKey]['other_minor'] += $amountMinor;
                    break;
                default:
                    $adjustmentsMinor += $signedMinor;
                    $grouped[$groupKey]['adjustment_minor'] += $signedMinor;
                    break;
            }

            $grouped[$groupKey]['net_minor'] += $signedMinor;
            $grouped[$groupKey]['transaction_ids'][] = (int) $tx['id'];
        }

        $netPayableMinor = $grossCodMinor - $shippingMinor - $otherMinor + $adjustmentsMinor;

        $items = [];
        foreach ($grouped as $g) {
            $items[] = [
                'shipment_id' => $g['shipment_id'],
                'tracking_number' => $g['tracking_number'],
                'order_reference' => $g['order_reference'],
                'transaction_date' => $g['transaction_date'],
                'cod_amount' => (float) $this->fromMinor($g['cod_minor']),
                'shipping_charges' => (float) $this->fromMinor($g['shipping_minor']),
                'other_charges' => (float) $this->fromMinor($g['other_minor']),
                'adjustments' => (float) $this->fromMinor($g['adjustment_minor']),
                'net_amount' => (float) $this->fromMinor($g['net_minor']),
                'transaction_ids' => $g['transaction_ids'],
            ];
        }

        return [
            'transaction_count' => count($rows),
            'shipment_count' => count($grouped),
            'gross_cod_amount' => (float) $this->fromMinor($grossCodMinor),
            'shipping_charges' => (float) $this->fromMinor($shippingMinor),
            'other_charges' => (float) $this->fromMinor($otherMinor),
            'adjustments' => (float) $this->fromMinor($adjustmentsMinor),
            'net_payable_amount' => (float) $this->fromMinor($netPayableMinor),
            'currency' => 'PKR',
            'items' => $items,
        ];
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

        $sql = "SELECT
                    st.*,
                    (SELECT COUNT(*) FROM settlement_items si WHERE si.settlement_id = st.id) AS transaction_count
                FROM settlements st
                WHERE {$whereSql}
                ORDER BY st.created_at DESC, st.id DESC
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

            $grossCodMinor = 0;
            $shippingChargesMinor = 0;
            $otherChargesMinor = 0;
            $adjustmentsMinor = 0;
            $shipmentIds = [];
            $minDate = null;
            $maxDate = null;

            foreach ($transactions as $tx) {
                $amountMinor = $this->toMinor($tx['amount']);
                $signedMinor = $tx['direction'] === 'credit' ? $amountMinor : -$amountMinor;

                switch ($tx['transaction_type']) {
                    case 'cod_collection':
                        $grossCodMinor += $amountMinor;
                        break;
                    case 'shipping_charge':
                        $shippingChargesMinor += $amountMinor;
                        break;
                    case 'other_charge':
                        $otherChargesMinor += $amountMinor;
                        break;
                    default:
                        $adjustmentsMinor += $signedMinor;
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

            $netPayableMinor = $grossCodMinor - $shippingChargesMinor - $otherChargesMinor + $adjustmentsMinor;
            if ($netPayableMinor <= 0) {
                throw new DomainException(
                    'Net payable settlement amount must be greater than zero.',
                    422
                );
            }

            $netPayableStr = $this->fromMinor($netPayableMinor);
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
                    'gross_cod_amount' => $this->fromMinor($grossCodMinor),
                    'shipping_charges' => $this->fromMinor($shippingChargesMinor),
                    'other_charges' => $this->fromMinor($otherChargesMinor),
                    'adjustments' => $this->fromMinor($adjustmentsMinor),
                    'net_payable_amount' => $netPayableStr,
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
                        $this->fromMinor($this->toMinor($tx['amount'])),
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
                    'Settlement %s requested for %s %s (%d transaction(s)).',
                    $reference,
                    'PKR',
                    $netPayableStr,
                    count($transactions)
                ),
                null,
                'pending',
                'merchant'
            );

            (new NotificationService($db))->createSafe(
                merchantId: $merchantId,
                type: 'cod.settlement_requested',
                title: 'COD Settlement Requested',
                message: "Your settlement request {$reference} for PKR {$netPayableStr} has been submitted.",
                data: ['settlement_id' => $settlementId, 'reference' => $reference, 'amount' => $netPayableStr],
                actionUrl: '/finance/settlements/' . rawurlencode($reference),
                dedupeKey: "settlement:{$settlementId}:cod.settlement_requested",
                db: $db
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
        $expectedMinor = $this->toMinor($row['expected_amount']);
        $collectedMinor = $this->toMinor($row['collected_amount']);
        $remainingMinor = max(0, $expectedMinor - $collectedMinor);

        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'shipment_id' => (int) $row['shipment_id'],
            'tracking_number' => $row['tracking_number'] ?? null,
            'order_reference' => $row['order_reference'] ?? null,
            'receiver_name' => $row['receiver_name'] ?? null,
            'receiver_phone' => $row['receiver_phone'] ?? null,
            'delivery_city' => $row['delivery_city'] ?? null,
            'shipment_status' => $row['shipment_status'] ?? null,
            'shipment_delivered_at' => $row['shipment_delivered_at'] ?? null,
            'expected_amount' => (float) $this->fromMinor($expectedMinor),
            'collected_amount' => (float) $this->fromMinor($collectedMinor),
            'remaining_amount' => (float) $this->fromMinor($remainingMinor),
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
            'transaction_count' => isset($row['transaction_count']) ? (int) $row['transaction_count'] : 0,
            'gross_cod_amount' => (float) $this->fromMinor($this->toMinor($row['gross_cod_amount'])),
            'shipping_charges' => (float) $this->fromMinor($this->toMinor($row['shipping_charges'])),
            'other_charges' => (float) $this->fromMinor($this->toMinor($row['other_charges'])),
            'adjustments' => (float) $this->fromMinor($this->toMinor($row['adjustments'])),
            'net_payable_amount' => (float) $this->fromMinor($this->toMinor($row['net_payable_amount'])),
            'currency' => $row['currency'] ?? 'PKR',
            'status' => $row['status'],
            'bank_name' => $row['bank_name'],
            'account_title' => $row['account_title'],
            'account_number_masked' => $row['account_number_masked'],
            'iban_masked' => !empty($row['iban']) ? $this->maskAccountNumber((string) $row['iban']) : null,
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

    /**
     * Exact DECIMAL -> integer minor-unit (paisa/cents) conversion with zero float drift.
     */
    private function toMinor(string|int|float|null $amount): int
    {
        if ($amount === null) {
            return 0;
        }
        $raw = trim((string) $amount);
        if ($raw === '') {
            return 0;
        }
        $negative = str_starts_with($raw, '-');
        $unsigned = ltrim($raw, '+-');
        if (!preg_match('/^\d+(\.\d+)?$/', $unsigned)) {
            return (int) round(((float) $raw) * 100);
        }
        $parts = explode('.', $unsigned, 2);
        $whole = (int) $parts[0];
        $fracStr = str_pad(substr($parts[1] ?? '', 0, 2), 2, '0');
        $minor = ($whole * 100) + (int) $fracStr;
        return $negative ? -$minor : $minor;
    }

    /**
     * Format integer minor units (paisa/cents) back into a canonical DECIMAL(14,2) string.
     */
    private function fromMinor(int $minor): string
    {
        $sign = $minor < 0 ? '-' : '';
        $abs = abs($minor);
        $whole = intdiv($abs, 100);
        $frac = $abs % 100;
        return sprintf('%s%d.%02d', $sign, $whole, $frac);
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
