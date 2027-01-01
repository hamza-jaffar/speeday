<?php

declare(strict_types=1);

namespace Service\Shipment;

use Database;
use DateTimeImmutable;
use DomainException;
use PDO;
use Throwable;

class ShipperAdviceService
{
    public const STATUSES = ['pending', 'answered', 'expired', 'cancelled'];
    public const ACTIONS = ['reattempt', 'return_to_origin'];
    private const DEFAULT_DUE_HOURS = 24;

    public function __construct(private Database $db) {}

    /**
     * Initialize pending shipper advice records for merchant shipments whose current
     * status is `delivery_failed` and that do not already have a pending advice record.
     *
     * @throws Throwable
     */
    public function syncFailedShipments(int $merchantId): array
    {
        return $this->db->transaction(function (Database $db) use ($merchantId) {
            $shipments = $db->fetchAll(
                "SELECT
                    s.id,
                    s.tracking_number,
                    s.updated_at,
                    (SELECT se.description
                     FROM shipment_events se
                     WHERE se.shipment_id = s.id AND se.merchant_id = s.merchant_id AND se.status = 'delivery_failed'
                     ORDER BY se.event_time DESC, se.id DESC
                     LIMIT 1
                    ) AS last_failure_reason,
                    (SELECT COUNT(*)
                     FROM shipment_events se
                     WHERE se.shipment_id = s.id AND se.merchant_id = s.merchant_id AND se.status = 'delivery_failed'
                    ) AS failed_attempts_count
                 FROM shipments s
                 LEFT JOIN shipper_advices sa
                   ON sa.shipment_id = s.id AND sa.status = 'pending'
                 WHERE s.merchant_id = ?
                   AND s.status = 'delivery_failed'
                   AND sa.id IS NULL
                 ORDER BY s.updated_at DESC, s.id DESC",
                [$merchantId]
            );

            $created = 0;
            foreach ($shipments as $s) {
                $reason = trim((string) ($s['last_failure_reason'] ?? ''));
                if ($reason === '') {
                    $reason = 'Delivery attempt failed — awaiting merchant instructions.';
                }

                $attempts = max(1, (int) ($s['failed_attempts_count'] ?? 1));
                $dueAt = date('Y-m-d H:i:s', time() + (self::DEFAULT_DUE_HOURS * 3600));

                $db->insert(
                    'INSERT INTO shipper_advices (
                        merchant_id, shipment_id, advice_reference, failure_reason,
                        attempt_number, status, due_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [
                        $merchantId,
                        (int) $s['id'],
                        $this->generateReference('ADV'),
                        mb_substr($reason, 0, 500),
                        $attempts,
                        'pending',
                        $dueAt,
                    ]
                );
                $created++;
            }

            return ['synced_count' => $created];
        });
    }

    /**
     * Paginated list of pending or answered shipper advice records scoped to merchant.
     */
    public function list(int $merchantId, array $filters = []): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(5, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;
        $tab = strtolower(trim((string) ($filters['tab'] ?? 'pending')));

        $clauses = ['sa.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if ($tab === 'history') {
            $clauses[] = "sa.status IN ('answered', 'expired', 'cancelled')";
        } elseif (!empty($filters['status']) && in_array($filters['status'], self::STATUSES, true)) {
            $clauses[] = 'sa.status = :status';
            $params['status'] = $filters['status'];
        } else {
            $clauses[] = "sa.status = 'pending'";
        }

        if (!empty($filters['action_taken']) && in_array($filters['action_taken'], self::ACTIONS, true)) {
            $clauses[] = 'sa.action_taken = :action_taken';
            $params['action_taken'] = $filters['action_taken'];
        }

        if (!empty($filters['overdue_only']) && filter_var($filters['overdue_only'], FILTER_VALIDATE_BOOLEAN)) {
            $clauses[] = "sa.status = 'pending' AND sa.due_at IS NOT NULL AND sa.due_at < NOW()";
        }

        if (!empty($filters['search'])) {
            $like = '%' . trim((string) $filters['search']) . '%';
            $clauses[] = '(sa.advice_reference LIKE :s_ref OR s.tracking_number LIKE :s_tn OR s.receiver_name LIKE :s_rn OR s.delivery_city LIKE :s_dc OR sa.failure_reason LIKE :s_fr)';
            $params['s_ref'] = $like;
            $params['s_tn'] = $like;
            $params['s_rn'] = $like;
            $params['s_dc'] = $like;
            $params['s_fr'] = $like;
        }

        $whereSql = implode(' AND ', $clauses);

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS cnt
             FROM shipper_advices sa
             INNER JOIN shipments s ON s.id = sa.shipment_id
             WHERE {$whereSql}",
            $params
        );
        $total = (int) ($countRow['cnt'] ?? 0);

        $orderSql = $tab === 'history'
            ? 'ORDER BY sa.responded_at DESC, sa.id DESC'
            : 'ORDER BY (CASE WHEN sa.due_at IS NOT NULL AND sa.due_at < NOW() THEN 0 ELSE 1 END) ASC, sa.due_at ASC, sa.id DESC';

        $stmt = $this->db->pdo()->prepare(
            "SELECT
                sa.*,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.delivery_city,
                s.delivery_address,
                s.payment_type,
                s.cod_amount,
                s.currency,
                s.status AS shipment_status,
                u.name AS responded_by_name
             FROM shipper_advices sa
             INNER JOIN shipments s ON s.id = sa.shipment_id
             LEFT JOIN users u ON u.id = sa.responded_by_user_id
             WHERE {$whereSql}
             {$orderSql}
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $summaryRow = $this->db->fetchOne(
            "SELECT
                COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
                COALESCE(SUM(CASE WHEN status = 'pending' AND due_at IS NOT NULL AND due_at < NOW() THEN 1 ELSE 0 END), 0) AS overdue_count,
                COALESCE(SUM(CASE WHEN status = 'answered' THEN 1 ELSE 0 END), 0) AS answered_count,
                COALESCE(SUM(CASE WHEN status = 'answered' AND action_taken = 'reattempt' THEN 1 ELSE 0 END), 0) AS reattempt_count,
                COALESCE(SUM(CASE WHEN status = 'answered' AND action_taken = 'return_to_origin' THEN 1 ELSE 0 END), 0) AS rto_count
             FROM shipper_advices
             WHERE merchant_id = ?",
            [$merchantId]
        );

        return [
            'advices' => array_map([$this, 'formatAdvice'], $stmt->fetchAll(PDO::FETCH_ASSOC)),
            'summary' => [
                'pending_count' => (int) ($summaryRow['pending_count'] ?? 0),
                'overdue_count' => (int) ($summaryRow['overdue_count'] ?? 0),
                'answered_count' => (int) ($summaryRow['answered_count'] ?? 0),
                'reattempt_count' => (int) ($summaryRow['reattempt_count'] ?? 0),
                'rto_count' => (int) ($summaryRow['rto_count'] ?? 0),
            ],
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function getById(int $merchantId, int $id): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT
                sa.*,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.delivery_city,
                s.delivery_address,
                s.payment_type,
                s.cod_amount,
                s.currency,
                s.status AS shipment_status,
                u.name AS responded_by_name
             FROM shipper_advices sa
             INNER JOIN shipments s ON s.id = sa.shipment_id
             LEFT JOIN users u ON u.id = sa.responded_by_user_id
             WHERE sa.id = ? AND sa.merchant_id = ?
             LIMIT 1',
            [$id, $merchantId]
        );

        return $row !== null ? $this->formatAdvice($row) : null;
    }

    /**
     * Merchant submits a response to a pending shipper advice request:
     * - `reattempt` (Try Again): optional corrected phone, address, preferred delivery date, rider instructions.
     * - `return_to_origin` (Return to Me): opens a linked RTO record in `shipment_returns`.
     *
     * @throws Throwable
     */
    public function respond(int $merchantId, int $userId, array $data): array
    {
        $adviceId = (int) ($data['advice_id'] ?? 0);
        $action = trim((string) ($data['action'] ?? ''));

        if ($adviceId <= 0) {
            throw new DomainException('Valid advice ID is required.', 422);
        }

        if (!in_array($action, self::ACTIONS, true)) {
            throw new DomainException('Action must be either reattempt or return_to_origin.', 422);
        }

        $correctedPhone = $this->nullableTrim($data['corrected_phone'] ?? null);
        $correctedAddress = $this->nullableTrim($data['corrected_address'] ?? null);
        $preferredDate = $this->nullableTrim($data['preferred_delivery_date'] ?? null);
        $riderInstructions = $this->nullableTrim($data['rider_instructions'] ?? null);
        $merchantRemarks = $this->nullableTrim($data['merchant_remarks'] ?? null);

        if ($preferredDate !== null) {
            $parsed = DateTimeImmutable::createFromFormat('Y-m-d', $preferredDate);
            if (!$parsed || $parsed->format('Y-m-d') !== $preferredDate) {
                throw new DomainException('Preferred delivery date must be in YYYY-MM-DD format.', 422);
            }
        }

        if ($correctedPhone !== null && strlen($correctedPhone) > 30) {
            throw new DomainException('Corrected phone number must not exceed 30 characters.', 422);
        }

        return $this->db->transaction(function (Database $db) use (
            $merchantId,
            $userId,
            $adviceId,
            $action,
            $correctedPhone,
            $correctedAddress,
            $preferredDate,
            $riderInstructions,
            $merchantRemarks
        ) {
            $existing = $db->fetchOne(
                'SELECT sa.*, s.tracking_number, s.delivery_city, s.status AS shipment_status
                 FROM shipper_advices sa
                 INNER JOIN shipments s ON s.id = sa.shipment_id
                 WHERE sa.id = ? AND sa.merchant_id = ?
                 FOR UPDATE',
                [$adviceId, $merchantId]
            );

            if ($existing === null) {
                throw new DomainException('Shipper advice request not found.', 404);
            }

            if ((string) $existing['status'] !== 'pending') {
                throw new DomainException('This advice request has already been answered.', 422);
            }

            $shipmentId = (int) $existing['shipment_id'];
            $trackingNumber = (string) $existing['tracking_number'];

            $db->execute(
                "UPDATE shipper_advices
                 SET status = 'answered',
                     action_taken = ?,
                     responded_by_user_id = ?,
                     corrected_phone = ?,
                     corrected_address = ?,
                     preferred_delivery_date = ?,
                     rider_instructions = ?,
                     merchant_remarks = ?,
                     responded_at = NOW()
                 WHERE id = ? AND merchant_id = ?",
                [
                    $action,
                    $userId,
                    $action === 'reattempt' ? $correctedPhone : null,
                    $action === 'reattempt' ? $correctedAddress : null,
                    $action === 'reattempt' ? $preferredDate : null,
                    $action === 'reattempt' ? $riderInstructions : null,
                    $merchantRemarks,
                    $adviceId,
                    $merchantId,
                ]
            );

            if ($action === 'reattempt') {
                $updates = [];
                $updateParams = [];
                if ($correctedPhone !== null) {
                    $updates[] = 'receiver_phone = ?';
                    $updateParams[] = $correctedPhone;
                }
                if ($correctedAddress !== null) {
                    $updates[] = 'delivery_address = ?';
                    $updateParams[] = $correctedAddress;
                }
                if ($riderInstructions !== null) {
                    $updates[] = 'delivery_instructions = ?';
                    $updateParams[] = $riderInstructions;
                }
                if (!empty($updates)) {
                    $updateParams[] = $shipmentId;
                    $updateParams[] = $merchantId;
                    $db->execute(
                        'UPDATE shipments SET ' . implode(', ', $updates) . ' WHERE id = ? AND merchant_id = ?',
                        $updateParams
                    );
                }

                $descParts = ["Merchant requested delivery reattempt for {$trackingNumber}."];
                if ($preferredDate !== null) {
                    $descParts[] = "Preferred date: {$preferredDate}.";
                }
                if ($correctedPhone !== null) {
                    $descParts[] = "Updated phone: {$correctedPhone}.";
                }
                if ($riderInstructions !== null) {
                    $descParts[] = "Instructions: {$riderInstructions}";
                }

                $db->insert(
                    'INSERT INTO shipment_events (
                        shipment_id, merchant_id, event_type, description, location, status, event_source
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [
                        $shipmentId,
                        $merchantId,
                        'shipper_advice_reattempt',
                        mb_substr(implode(' ', $descParts), 0, 500),
                        $existing['delivery_city'],
                        $existing['shipment_status'],
                        'merchant',
                    ]
                );
            } else {
                // Return to origin: ensure no duplicate active return request exists
                $activeReturn = $db->fetchOne(
                    "SELECT id FROM shipment_returns
                     WHERE shipment_id = ? AND merchant_id = ? AND status NOT IN ('rejected', 'cancelled')
                     LIMIT 1",
                    [$shipmentId, $merchantId]
                );

                if ($activeReturn === null) {
                    $returnReason = $merchantRemarks !== null
                        ? "Shipper Advice RTO: {$merchantRemarks}"
                        : "Shipper Advice RTO: {$existing['failure_reason']}";

                    $db->insert(
                        "INSERT INTO shipment_returns (
                            shipment_id, merchant_id, requested_by_user_id,
                            return_reference, return_type, reason, status
                        ) VALUES (?, ?, ?, ?, 'rto', ?, 'requested')",
                        [
                            $shipmentId,
                            $merchantId,
                            $userId,
                            $this->generateReference('RTO'),
                            mb_substr($returnReason, 0, 500),
                        ]
                    );
                }

                $db->insert(
                    'INSERT INTO shipment_events (
                        shipment_id, merchant_id, event_type, description, location, status, event_source
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)',
                    [
                        $shipmentId,
                        $merchantId,
                        'shipper_advice_rto',
                        mb_substr(
                            "Merchant requested Return to Origin (RTO) for {$trackingNumber}."
                                . ($merchantRemarks ? " Remarks: {$merchantRemarks}" : ''),
                            0,
                            500
                        ),
                        $existing['delivery_city'],
                        $existing['shipment_status'],
                        'merchant',
                    ]
                );
            }

            return $this->getById($merchantId, $adviceId);
        });
    }

    private function formatAdvice(array $row): array
    {
        $now = time();
        $dueTs = !empty($row['due_at']) ? strtotime((string) $row['due_at']) : false;
        $createdTs = !empty($row['created_at']) ? strtotime((string) $row['created_at']) : $now;

        $isPending = (string) $row['status'] === 'pending';
        $isOverdue = $isPending && $dueTs !== false && $dueTs < $now;
        $waitingHours = $isPending && $createdTs !== false
            ? max(0, (int) floor(($now - $createdTs) / 3600))
            : 0;

        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'shipment_id' => (int) $row['shipment_id'],
            'advice_reference' => (string) $row['advice_reference'],
            'tracking_number' => (string) ($row['tracking_number'] ?? ''),
            'order_reference' => $row['order_reference'] ?? null,
            'receiver_name' => (string) ($row['receiver_name'] ?? ''),
            'receiver_phone' => (string) ($row['receiver_phone'] ?? ''),
            'delivery_city' => (string) ($row['delivery_city'] ?? ''),
            'delivery_address' => (string) ($row['delivery_address'] ?? ''),
            'payment_type' => (string) ($row['payment_type'] ?? 'cod'),
            'cod_amount' => round((float) ($row['cod_amount'] ?? 0), 2),
            'currency' => (string) ($row['currency'] ?? 'PKR'),
            'shipment_status' => (string) ($row['shipment_status'] ?? ''),
            'failure_reason' => (string) $row['failure_reason'],
            'attempt_number' => (int) $row['attempt_number'],
            'status' => (string) $row['status'],
            'action_taken' => $row['action_taken'],
            'corrected_phone' => $row['corrected_phone'],
            'corrected_address' => $row['corrected_address'],
            'preferred_delivery_date' => $row['preferred_delivery_date'],
            'rider_instructions' => $row['rider_instructions'],
            'merchant_remarks' => $row['merchant_remarks'],
            'responded_by_name' => $row['responded_by_name'] ?? null,
            'due_at' => $row['due_at'],
            'responded_at' => $row['responded_at'],
            'is_overdue' => $isOverdue,
            'waiting_hours' => $waitingHours,
            'created_at' => (string) $row['created_at'],
            'updated_at' => (string) $row['updated_at'],
        ];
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
