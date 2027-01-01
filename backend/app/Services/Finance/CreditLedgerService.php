<?php

declare(strict_types=1);

namespace Service\Finance;

use Database;
use DomainException;
use PDO;
use Service\Audit\AuditLogService;
use Service\Notification\NotificationService;
use Throwable;

/**
 * Strictly separate Credit Ledger & Credit Invoice service.
 *
 * Represents money the merchant owes the courier (courier charges, packaging,
 * special services, insurance, adjustments, invoice payments).
 * NEVER mixes with COD collections or COD settlements.
 */
class CreditLedgerService
{
    public const ENTRY_TYPES = [
        'shipment_charge',
        'packaging_charge',
        'special_service_charge',
        'insurance_charge',
        'additional_charge',
        'invoice_payment',
        'credit_adjustment',
        'charge_reversal',
    ];

    public const INVOICE_STATUSES = [
        'draft',
        'issued',
        'partially_paid',
        'paid',
        'overdue',
        'cancelled',
    ];

    private NotificationService $notificationService;
    private AuditLogService $auditService;

    public function __construct(private Database $db)
    {
        $this->notificationService = new NotificationService($db);
        $this->auditService = new AuditLogService($db);
    }

    /**
     * Compute credit ledger summary KPIs directly from immutable ledger entries & invoices.
     */
    public function getSummary(int $merchantId): array
    {
        $ledgerRow = $this->db->fetchOne(
            "SELECT
                COALESCE(SUM(CASE WHEN direction = 'debit' THEN amount ELSE 0 END), 0) AS total_charges,
                COALESCE(SUM(CASE WHEN direction = 'credit' AND entry_type = 'invoice_payment' THEN amount ELSE 0 END), 0) AS total_paid,
                COALESCE(SUM(CASE WHEN direction = 'credit' AND entry_type != 'invoice_payment' THEN amount ELSE 0 END), 0) AS total_credits,
                COALESCE(SUM(CASE WHEN direction = 'debit' AND invoice_id IS NULL THEN amount ELSE 0 END), 0) AS uninvoiced_debits,
                COALESCE(SUM(CASE WHEN direction = 'credit' AND entry_type = 'charge_reversal' AND invoice_id IS NULL THEN amount ELSE 0 END), 0) AS uninvoiced_reversals
             FROM credit_ledger_entries
             WHERE merchant_id = ?",
            [$merchantId]
        );

        $invRow = $this->db->fetchOne(
            "SELECT
                COALESCE(SUM(CASE WHEN status IN ('issued', 'partially_paid', 'overdue') THEN outstanding_amount ELSE 0 END), 0) AS total_invoice_outstanding,
                COALESCE(SUM(CASE WHEN status IN ('issued', 'partially_paid', 'overdue') AND due_date < CURDATE() THEN outstanding_amount ELSE 0 END), 0) AS overdue_amount,
                COUNT(CASE WHEN status IN ('issued', 'partially_paid', 'overdue') THEN 1 END) AS outstanding_invoices_count
             FROM credit_invoices
             WHERE merchant_id = ?",
            [$merchantId]
        );

        $totalCharges = round((float) ($ledgerRow['total_charges'] ?? 0), 2);
        $totalPaid = round((float) ($ledgerRow['total_paid'] ?? 0), 2);
        $totalCredits = round((float) ($ledgerRow['total_credits'] ?? 0), 2);
        $outstandingBalance = round(max(0.0, $totalCharges - $totalPaid - $totalCredits), 2);
        $uninvoiced = round(max(0.0, (float) ($ledgerRow['uninvoiced_debits'] ?? 0) - (float) ($ledgerRow['uninvoiced_reversals'] ?? 0)), 2);

        return [
            'currency' => 'PKR',
            'total_charges' => $totalCharges,
            'total_paid' => $totalPaid,
            'total_credits' => $totalCredits,
            'outstanding_balance' => $outstandingBalance,
            'overdue_amount' => round((float) ($invRow['overdue_amount'] ?? 0), 2),
            'uninvoiced_charges' => $uninvoiced,
            'outstanding_invoices_count' => (int) ($invRow['outstanding_invoices_count'] ?? 0),
        ];
    }

    /**
     * Paginated credit ledger entries with running balance computed from chronological order.
     */
    public function listEntries(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        $where = ['e.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['entry_type']) && in_array((string) $filters['entry_type'], self::ENTRY_TYPES, true)) {
            $where[] = 'e.entry_type = :entry_type';
            $params['entry_type'] = (string) $filters['entry_type'];
        }

        if (!empty($filters['date_from'])) {
            $where[] = 'DATE(e.entry_date) >= :date_from';
            $params['date_from'] = (string) $filters['date_from'];
        }

        if (!empty($filters['date_to'])) {
            $where[] = 'DATE(e.entry_date) <= :date_to';
            $params['date_to'] = (string) $filters['date_to'];
        }

        if (!empty($filters['search'])) {
            $search = '%' . trim((string) $filters['search']) . '%';
            $where[] = '(e.entry_reference LIKE :s_ref OR e.description LIKE :s_desc OR s.tracking_number LIKE :s_cn OR i.invoice_number LIKE :s_inv)';
            $params['s_ref'] = $search;
            $params['s_desc'] = $search;
            $params['s_cn'] = $search;
            $params['s_inv'] = $search;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare(
            "SELECT COUNT(*) FROM credit_ledger_entries e
             LEFT JOIN shipments s ON s.id = e.shipment_id
             LEFT JOIN credit_invoices i ON i.id = e.invoice_id
             WHERE {$whereSql}"
        );
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        // Compute running balance chronologically using window function (MySQL 8+/MariaDB 10.2+)
        $sql = "SELECT * FROM (
                    SELECT
                        e.id,
                        e.merchant_id,
                        e.shipment_id,
                        e.invoice_id,
                        e.entry_reference,
                        e.entry_type,
                        e.direction,
                        e.amount,
                        e.currency,
                        e.description,
                        e.external_reference,
                        e.entry_date,
                        s.tracking_number,
                        i.invoice_number,
                        SUM(CASE WHEN e.direction = 'debit' THEN e.amount ELSE -e.amount END)
                            OVER (PARTITION BY e.merchant_id ORDER BY e.entry_date ASC, e.id ASC) AS running_balance
                    FROM credit_ledger_entries e
                    LEFT JOIN shipments s ON s.id = e.shipment_id
                    LEFT JOIN credit_invoices i ON i.id = e.invoice_id
                    WHERE {$whereSql}
                ) AS ledger_rows
                ORDER BY entry_date DESC, id DESC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $entries = array_map([$this, 'formatEntry'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'entries' => $entries,
            'summary' => $this->getSummary($merchantId),
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    /**
     * List invoices scoped strictly to merchant.
     */
    public function listInvoices(int $merchantId, array $filters = []): array
    {
        $pdo = $this->db->pdo();

        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(1, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $where = ['merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['status'])) {
            $status = strtolower(trim((string) $filters['status']));
            if ($status === 'overdue') {
                $where[] = "(status = 'overdue' OR (status IN ('issued', 'partially_paid') AND due_date < CURDATE()))";
            } elseif (in_array($status, self::INVOICE_STATUSES, true)) {
                $where[] = 'status = :status';
                $params['status'] = $status;
            }
        }

        if (!empty($filters['search'])) {
            $search = '%' . trim((string) $filters['search']) . '%';
            $where[] = 'invoice_number LIKE :search';
            $params['search'] = $search;
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM credit_invoices WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int) $countStmt->fetchColumn();

        $stmt = $pdo->prepare(
            "SELECT * FROM credit_invoices
             WHERE {$whereSql}
             ORDER BY issue_date DESC, id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $k => $v) {
            $stmt->bindValue(':' . $k, $v);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $invoices = array_map([$this, 'formatInvoice'], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'invoices' => $invoices,
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    /**
     * Get full invoice detail including shipment-wise breakdown and payment history.
     */
    public function getInvoiceDetail(int $merchantId, string $invoiceNumberOrId): ?array
    {
        if (ctype_digit($invoiceNumberOrId)) {
            $invoice = $this->db->fetchOne(
                'SELECT * FROM credit_invoices WHERE id = ? AND merchant_id = ? LIMIT 1',
                [(int) $invoiceNumberOrId, $merchantId]
            );
        } else {
            $invoice = $this->db->fetchOne(
                'SELECT * FROM credit_invoices WHERE invoice_number = ? AND merchant_id = ? LIMIT 1',
                [trim($invoiceNumberOrId), $merchantId]
            );
        }

        if ($invoice === null) {
            return null;
        }

        $invoiceId = (int) $invoice['id'];

        $entries = $this->db->fetchAll(
            'SELECT e.*, s.tracking_number, i.invoice_number
             FROM credit_ledger_entries e
             LEFT JOIN shipments s ON s.id = e.shipment_id
             LEFT JOIN credit_invoices i ON i.id = e.invoice_id
             WHERE e.invoice_id = ? AND e.merchant_id = ?
             ORDER BY e.entry_date ASC, e.id ASC',
            [$invoiceId, $merchantId]
        );

        $payments = $this->db->fetchAll(
            'SELECT * FROM credit_invoice_payments
             WHERE invoice_id = ? AND merchant_id = ?
             ORDER BY payment_date DESC, id DESC',
            [$invoiceId, $merchantId]
        );

        return [
            'invoice' => $this->formatInvoice($invoice),
            'items' => array_map([$this, 'formatEntry'], $entries),
            'payments' => array_map(static function (array $p): array {
                return [
                    'id' => (int) $p['id'],
                    'invoice_id' => (int) $p['invoice_id'],
                    'payment_reference' => (string) $p['payment_reference'],
                    'amount' => round((float) $p['amount'], 2),
                    'currency' => (string) $p['currency'],
                    'payment_method' => (string) $p['payment_method'],
                    'payment_date' => $p['payment_date'],
                    'notes' => $p['notes'],
                    'confirmed_by_source' => (string) $p['confirmed_by_source'],
                ];
            }, $payments),
        ];
    }

    /**
     * TRUSTED BACKEND OPERATION — Post a courier charge or reversal into the Credit Ledger.
     * Prevents duplicate posting via idempotency_key and excludes cancelled shipments.
     */
    public function postLedgerEntry(
        int $merchantId,
        string $entryType,
        string $direction,
        float $amount,
        string $description,
        ?int $shipmentId = null,
        ?int $invoiceId = null,
        ?string $externalReference = null,
        ?string $idempotencyKey = null,
        ?Database $db = null
    ): ?int {
        if (!in_array($entryType, self::ENTRY_TYPES, true)) {
            throw new DomainException("Unsupported credit ledger entry type: {$entryType}", 422);
        }
        if (!in_array($direction, ['debit', 'credit'], true)) {
            throw new DomainException("Invalid ledger direction: {$direction}", 422);
        }
        $normalizedAmount = round($amount, 2);
        if ($normalizedAmount <= 0) {
            throw new DomainException('Ledger entry amount must be greater than zero.', 422);
        }

        $conn = $db ?? $this->db;

        // Enforce rule: cancelled shipments must NOT generate new credit charges
        if ($shipmentId !== null && $direction === 'debit') {
            $shipment = $conn->fetchOne(
                'SELECT status FROM shipments WHERE id = ? AND merchant_id = ? LIMIT 1',
                [$shipmentId, $merchantId]
            );
            if ($shipment === null) {
                throw new DomainException('Shipment not found for merchant.', 404);
            }
            if ((string) $shipment['status'] === 'cancelled') {
                throw new DomainException('Cancelled shipments cannot generate credit charges.', 422);
            }
        }

        $reference = 'CR-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        $stmt = $conn->query(
            'INSERT IGNORE INTO credit_ledger_entries (
                merchant_id, shipment_id, invoice_id, entry_reference, idempotency_key,
                entry_type, direction, amount, currency, description, external_reference
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $merchantId,
                $shipmentId,
                $invoiceId,
                $reference,
                $idempotencyKey,
                $entryType,
                $direction,
                $normalizedAmount,
                'PKR',
                mb_substr(trim($description), 0, 500),
                $externalReference !== null ? mb_substr(trim($externalReference), 0, 150) : null,
            ]
        );

        if ($stmt->rowCount() === 0) {
            return null; // Idempotent duplicate ignored
        }

        return (int) $conn->pdo()->lastInsertId();
    }

    /**
     * TRUSTED BACKEND OPERATION — Generate an invoice for a merchant's uninvoiced credit charges
     * within the given billing period. Prevents duplicate invoices per merchant+period.
     *
     * @throws Throwable
     */
    public function generateInvoice(
        int $merchantId,
        string $periodStart,
        string $periodEnd,
        int $dueDays = 7,
        ?string $notes = null
    ): array {
        return $this->db->transaction(function (Database $db) use ($merchantId, $periodStart, $periodEnd, $dueDays, $notes) {
            $dup = $db->fetchOne(
                'SELECT id FROM credit_invoices WHERE merchant_id = ? AND period_start = ? AND period_end = ? LIMIT 1',
                [$merchantId, $periodStart, $periodEnd]
            );
            if ($dup !== null) {
                throw new DomainException('An invoice already exists for this merchant and billing period.', 409);
            }

            $entries = $db->fetchAll(
                "SELECT * FROM credit_ledger_entries
                 WHERE merchant_id = ?
                   AND invoice_id IS NULL
                   AND direction = 'debit'
                   AND DATE(entry_date) >= ?
                   AND DATE(entry_date) <= ?
                 FOR UPDATE",
                [$merchantId, $periodStart, $periodEnd]
            );

            if (empty($entries)) {
                throw new DomainException('No uninvoiced credit charges found in the specified billing period.', 422);
            }

            $shipmentCharges = 0.0;
            $packagingCharges = 0.0;
            $specialCharges = 0.0;
            $insuranceCharges = 0.0;
            $shipmentIds = [];

            foreach ($entries as $e) {
                $amt = (float) $e['amount'];
                if ($e['shipment_id'] !== null) {
                    $shipmentIds[(int) $e['shipment_id']] = true;
                }
                match ((string) $e['entry_type']) {
                    'packaging_charge' => $packagingCharges += $amt,
                    'special_service_charge' => $specialCharges += $amt,
                    'insurance_charge' => $insuranceCharges += $amt,
                    default => $shipmentCharges += $amt,
                };
            }

            $total = round($shipmentCharges + $packagingCharges + $specialCharges + $insuranceCharges, 2);
            $issueDate = date('Y-m-d');
            $dueDate = date('Y-m-d', strtotime("+{$dueDays} days"));
            $invoiceNumber = 'INV-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));

            $invoiceId = (int) $db->insert(
                'INSERT INTO credit_invoices (
                    merchant_id, invoice_number, period_start, period_end, issue_date, due_date,
                    total_shipments, shipment_charges, packaging_charges, special_service_charges,
                    insurance_charges, adjustments, total_amount, amount_paid, outstanding_amount,
                    currency, status, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, 0.00, ?, ?, ?, ?)',
                [
                    $merchantId,
                    $invoiceNumber,
                    $periodStart,
                    $periodEnd,
                    $issueDate,
                    $dueDate,
                    count($shipmentIds),
                    round($shipmentCharges, 2),
                    round($packagingCharges, 2),
                    round($specialCharges, 2),
                    round($insuranceCharges, 2),
                    $total,
                    $total,
                    'PKR',
                    'issued',
                    $notes !== null ? mb_substr(trim($notes), 0, 500) : null,
                ]
            );

            $entryIds = array_map(static fn (array $row): int => (int) $row['id'], $entries);
            $placeholders = implode(',', array_fill(0, count($entryIds), '?'));
            $db->execute(
                "UPDATE credit_ledger_entries SET invoice_id = ? WHERE id IN ({$placeholders}) AND merchant_id = ?",
                array_merge([$invoiceId], $entryIds, [$merchantId])
            );

            $this->auditService->log(
                action: 'credit_invoice_issued',
                module: 'credit_ledger',
                description: "Issued credit invoice {$invoiceNumber} for PKR " . number_format($total, 2),
                entityType: 'credit_invoice',
                entityId: $invoiceId,
                newValues: ['invoice_number' => $invoiceNumber, 'total_amount' => $total, 'due_date' => $dueDate],
                merchantId: $merchantId
            );

            $this->notificationService->createSafe(
                merchantId: $merchantId,
                type: 'cod.invoice_issued',
                title: 'New Credit Invoice Issued',
                message: "Credit invoice {$invoiceNumber} of PKR " . number_format($total, 2) . " has been issued (Due: {$dueDate}).",
                data: ['invoice_id' => $invoiceId, 'invoice_number' => $invoiceNumber, 'total_amount' => $total, 'due_date' => $dueDate],
                actionUrl: '/finance/credit-ledger/invoices/' . rawurlencode($invoiceNumber),
                dedupeKey: "invoice:{$invoiceId}:issued",
                db: $db
            );

            return $this->getInvoiceDetail($merchantId, (string) $invoiceId);
        });
    }

    /**
     * TRUSTED BACKEND OPERATION ONLY — Do NOT expose to merchant HTTP routes.
     * Confirm a full or partial payment against an issued credit invoice.
     *
     * @throws Throwable
     */
    public function recordInvoicePayment(
        int $invoiceId,
        float $amount,
        string $paymentReference,
        string $paymentMethod = 'bank_transfer',
        ?string $notes = null,
        string $confirmedBySource = 'finance_staff'
    ): array {
        $paymentAmount = round($amount, 2);
        if ($paymentAmount <= 0) {
            throw new DomainException('Payment amount must be greater than zero.', 422);
        }

        $paymentReference = trim($paymentReference);
        if ($paymentReference === '') {
            throw new DomainException('Payment reference is required.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($invoiceId, $paymentAmount, $paymentReference, $paymentMethod, $notes, $confirmedBySource) {
            $invoice = $db->fetchOne(
                'SELECT * FROM credit_invoices WHERE id = ? FOR UPDATE',
                [$invoiceId]
            );

            if ($invoice === null) {
                throw new DomainException('Credit invoice not found.', 404);
            }

            if (in_array((string) $invoice['status'], ['paid', 'cancelled'], true)) {
                throw new DomainException('This invoice cannot accept further payments.', 422);
            }

            $dupPay = $db->fetchOne(
                'SELECT id FROM credit_invoice_payments WHERE payment_reference = ? LIMIT 1',
                [$paymentReference]
            );
            if ($dupPay !== null) {
                throw new DomainException('Duplicate payment reference.', 409);
            }

            $outstanding = round((float) $invoice['outstanding_amount'], 2);
            if ($paymentAmount > $outstanding) {
                throw new DomainException("Payment amount exceeds outstanding balance of PKR {$outstanding}.", 422);
            }

            $merchantId = (int) $invoice['merchant_id'];
            $invoiceNumber = (string) $invoice['invoice_number'];

            $ledgerEntryId = $this->postLedgerEntry(
                merchantId: $merchantId,
                entryType: 'invoice_payment',
                direction: 'credit',
                amount: $paymentAmount,
                description: "Payment received for invoice {$invoiceNumber} (Ref: {$paymentReference})",
                shipmentId: null,
                invoiceId: $invoiceId,
                externalReference: $paymentReference,
                idempotencyKey: "inv_pay:{$paymentReference}",
                db: $db
            );

            $db->insert(
                'INSERT INTO credit_invoice_payments (
                    invoice_id, merchant_id, ledger_entry_id, payment_reference, amount,
                    currency, payment_method, notes, confirmed_by_source
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $invoiceId,
                    $merchantId,
                    $ledgerEntryId,
                    $paymentReference,
                    $paymentAmount,
                    'PKR',
                    $paymentMethod,
                    $notes !== null ? mb_substr(trim($notes), 0, 500) : null,
                    $confirmedBySource,
                ]
            );

            $newPaid = round((float) $invoice['amount_paid'] + $paymentAmount, 2);
            $newOutstanding = round(max(0.0, (float) $invoice['total_amount'] - $newPaid), 2);
            $newStatus = $newOutstanding <= 0.00 ? 'paid' : 'partially_paid';

            $db->execute(
                'UPDATE credit_invoices
                 SET amount_paid = ?, outstanding_amount = ?, status = ?, paid_at = IF(? = \'paid\', NOW(), paid_at)
                 WHERE id = ?',
                [$newPaid, $newOutstanding, $newStatus, $newStatus, $invoiceId]
            );

            $this->auditService->log(
                action: $newStatus === 'paid' ? 'credit_invoice_paid' : 'credit_invoice_partially_paid',
                module: 'credit_ledger',
                description: "Recorded payment of PKR " . number_format($paymentAmount, 2) . " on invoice {$invoiceNumber}",
                entityType: 'credit_invoice',
                entityId: $invoiceId,
                newValues: ['payment_reference' => $paymentReference, 'amount' => $paymentAmount, 'status' => $newStatus],
                merchantId: $merchantId
            );

            $this->notificationService->createSafe(
                merchantId: $merchantId,
                type: $newStatus === 'paid' ? 'cod.invoice_paid' : 'cod.invoice_payment_received',
                title: $newStatus === 'paid' ? 'Credit Invoice Paid' : 'Invoice Payment Received',
                message: $newStatus === 'paid'
                    ? "Your credit invoice {$invoiceNumber} has been paid in full."
                    : "Payment of PKR " . number_format($paymentAmount, 2) . " received for invoice {$invoiceNumber}. Remaining: PKR " . number_format($newOutstanding, 2) . '.',
                data: ['invoice_id' => $invoiceId, 'invoice_number' => $invoiceNumber, 'amount' => $paymentAmount, 'outstanding' => $newOutstanding],
                actionUrl: '/finance/credit-ledger/invoices/' . rawurlencode($invoiceNumber),
                dedupeKey: "invoice:{$invoiceId}:pay:{$paymentReference}",
                db: $db
            );

            return $this->getInvoiceDetail($merchantId, (string) $invoiceId);
        });
    }

    private function formatEntry(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'entry_reference' => (string) $row['entry_reference'],
            'entry_type' => (string) $row['entry_type'],
            'direction' => (string) $row['direction'],
            'amount' => round((float) $row['amount'], 2),
            'running_balance' => isset($row['running_balance']) ? round((float) $row['running_balance'], 2) : null,
            'currency' => (string) ($row['currency'] ?? 'PKR'),
            'description' => (string) $row['description'],
            'shipment_id' => $row['shipment_id'] !== null ? (int) $row['shipment_id'] : null,
            'tracking_number' => $row['tracking_number'] ?? null,
            'invoice_id' => $row['invoice_id'] !== null ? (int) $row['invoice_id'] : null,
            'invoice_number' => $row['invoice_number'] ?? null,
            'external_reference' => $row['external_reference'] ?? null,
            'entry_date' => $row['entry_date'],
        ];
    }

    private function formatInvoice(array $row): array
    {
        $status = (string) $row['status'];
        if (in_array($status, ['issued', 'partially_paid'], true) && strtotime((string) $row['due_date']) < strtotime(date('Y-m-d'))) {
            $status = 'overdue';
        }

        return [
            'id' => (int) $row['id'],
            'invoice_number' => (string) $row['invoice_number'],
            'period_start' => (string) $row['period_start'],
            'period_end' => (string) $row['period_end'],
            'issue_date' => (string) $row['issue_date'],
            'due_date' => (string) $row['due_date'],
            'total_shipments' => (int) $row['total_shipments'],
            'shipment_charges' => round((float) $row['shipment_charges'], 2),
            'packaging_charges' => round((float) $row['packaging_charges'], 2),
            'special_service_charges' => round((float) $row['special_service_charges'], 2),
            'insurance_charges' => round((float) $row['insurance_charges'], 2),
            'adjustments' => round((float) $row['adjustments'], 2),
            'total_amount' => round((float) $row['total_amount'], 2),
            'amount_paid' => round((float) $row['amount_paid'], 2),
            'outstanding_amount' => round((float) $row['outstanding_amount'], 2),
            'currency' => (string) ($row['currency'] ?? 'PKR'),
            'status' => $status,
            'notes' => $row['notes'],
            'paid_at' => $row['paid_at'],
            'created_at' => $row['created_at'],
        ];
    }
}
