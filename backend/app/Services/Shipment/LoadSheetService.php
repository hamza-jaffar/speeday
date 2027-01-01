<?php

declare(strict_types=1);

namespace Service\Shipment;

use Database;
use DomainException;
use PDO;
use Throwable;

class LoadSheetService
{
    public const STATUSES = ['draft', 'generated', 'handed_over', 'cancelled'];
    public const ELIGIBLE_SHIPMENT_STATUSES = ['pending', 'booked', 'pickup_requested'];

    public function __construct(private Database $db) {}

    /**
     * List eligible booked shipments belonging to the merchant that are not yet assigned
     * to any load sheet.
     */
    public function listUnassignedShipments(int $merchantId, array $filters = []): array
    {
        $clauses = [
            's.merchant_id = :merchant_id',
            "s.status IN ('pending', 'booked', 'pickup_requested')",
            'lss.id IS NULL',
        ];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['city'])) {
            $clauses[] = 's.delivery_city = :city';
            $params['city'] = trim((string) $filters['city']);
        }

        if (!empty($filters['search'])) {
            $like = '%' . trim((string) $filters['search']) . '%';
            $clauses[] = '(s.tracking_number LIKE :s_tn OR s.order_reference LIKE :s_or OR s.receiver_name LIKE :s_rn OR s.delivery_city LIKE :s_dc)';
            $params['s_tn'] = $like;
            $params['s_or'] = $like;
            $params['s_rn'] = $like;
            $params['s_dc'] = $like;
        }

        $whereSql = implode(' AND ', $clauses);

        $rows = $this->db->fetchAll(
            "SELECT
                s.id,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.pickup_city,
                s.delivery_city,
                s.delivery_address,
                s.quantity,
                s.weight,
                s.payment_type,
                s.cod_amount,
                s.currency,
                s.status,
                s.created_at
             FROM shipments s
             LEFT JOIN load_sheet_shipments lss ON lss.shipment_id = s.id
             WHERE {$whereSql}
             ORDER BY s.created_at DESC, s.id DESC",
            $params
        );

        $cities = array_values(array_unique(array_map(
            static fn(array $r): string => (string) $r['delivery_city'],
            $rows
        )));
        sort($cities);

        return [
            'shipments' => array_map([$this, 'formatShipmentItem'], $rows),
            'cities' => $cities,
        ];
    }

    /**
     * Create a new load sheet from selected unassigned shipments inside a transaction.
     *
     * @throws Throwable
     */
    public function create(int $merchantId, int $userId, array $data): array
    {
        $rawIds = $data['shipment_ids'] ?? [];
        if (!is_array($rawIds) || empty($rawIds)) {
            throw new DomainException('Please select at least one shipment to generate a load sheet.', 422);
        }

        $shipmentIds = array_values(array_unique(array_filter(
            array_map('intval', $rawIds),
            static fn(int $id): bool => $id > 0
        )));

        if (empty($shipmentIds)) {
            throw new DomainException('Please select valid shipments.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $userId, $shipmentIds, $data) {
            $placeholders = implode(',', array_fill(0, count($shipmentIds), '?'));

            // Lock selected shipments belonging to this merchant
            $params = array_merge([$merchantId], $shipmentIds);
            $shipments = $db->fetchAll(
                "SELECT s.*, lss.id AS existing_lss_id
                 FROM shipments s
                 LEFT JOIN load_sheet_shipments lss ON lss.shipment_id = s.id
                 WHERE s.merchant_id = ? AND s.id IN ({$placeholders})
                 FOR UPDATE",
                $params
            );

            if (count($shipments) !== count($shipmentIds)) {
                throw new DomainException('One or more selected shipments were not found.', 422);
            }

            foreach ($shipments as $s) {
                if ($s['existing_lss_id'] !== null) {
                    throw new DomainException(
                        "Shipment {$s['tracking_number']} is already assigned to another load sheet.",
                        422
                    );
                }
                if (!in_array((string) $s['status'], self::ELIGIBLE_SHIPMENT_STATUSES, true)) {
                    throw new DomainException(
                        "Shipment {$s['tracking_number']} (status: {$s['status']}) is not eligible for a load sheet.",
                        422
                    );
                }
            }

            $totals = $this->calculateTotals($shipments);
            $loadSheetNumber = $this->generateNumber();

            $loadSheetId = (int) $db->insert(
                'INSERT INTO load_sheets (
                    merchant_id, created_by_user_id, load_sheet_number,
                    total_shipments, total_pieces, total_weight, total_cod_amount,
                    destinations_summary, currency, status, rider_name, vehicle_number, notes
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $merchantId,
                    $userId,
                    $loadSheetNumber,
                    $totals['total_shipments'],
                    $totals['total_pieces'],
                    $totals['total_weight'],
                    $totals['total_cod_amount'],
                    $totals['destinations_summary'],
                    'PKR',
                    'generated',
                    $this->nullableTrim($data['rider_name'] ?? null),
                    $this->nullableTrim($data['vehicle_number'] ?? null),
                    $this->nullableTrim($data['notes'] ?? null),
                ]
            );

            foreach ($shipments as $s) {
                $db->insert(
                    'INSERT INTO load_sheet_shipments (load_sheet_id, shipment_id) VALUES (?, ?)',
                    [$loadSheetId, (int) $s['id']]
                );
            }

            return $this->getById($merchantId, $loadSheetId, $db);
        });
    }

    /**
     * Paginated historical load sheets scoped strictly to the authenticated merchant.
     */
    public function list(int $merchantId, array $filters = []): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(5, (int) ($filters['per_page'] ?? 15)));
        $offset = ($page - 1) * $perPage;

        $clauses = ['ls.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        if (!empty($filters['status']) && in_array($filters['status'], self::STATUSES, true)) {
            $clauses[] = 'ls.status = :status';
            $params['status'] = $filters['status'];
        }

        if (!empty($filters['date_from'])) {
            $clauses[] = 'DATE(ls.created_at) >= :date_from';
            $params['date_from'] = $filters['date_from'];
        }

        if (!empty($filters['date_to'])) {
            $clauses[] = 'DATE(ls.created_at) <= :date_to';
            $params['date_to'] = $filters['date_to'];
        }

        if (!empty($filters['search'])) {
            $like = '%' . trim((string) $filters['search']) . '%';
            $clauses[] = '(ls.load_sheet_number LIKE :s_num OR ls.rider_name LIKE :s_rider OR ls.destinations_summary LIKE :s_dest)';
            $params['s_num'] = $like;
            $params['s_rider'] = $like;
            $params['s_dest'] = $like;
        }

        $whereSql = implode(' AND ', $clauses);

        $countRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS cnt FROM load_sheets ls WHERE {$whereSql}",
            $params
        );
        $total = (int) ($countRow['cnt'] ?? 0);

        $stmt = $this->db->pdo()->prepare(
            "SELECT ls.*
             FROM load_sheets ls
             WHERE {$whereSql}
             ORDER BY ls.created_at DESC, ls.id DESC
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
                COUNT(*) AS total_sheets,
                COALESCE(SUM(CASE WHEN status = 'generated' THEN 1 ELSE 0 END), 0) AS generated_count,
                COALESCE(SUM(CASE WHEN status = 'handed_over' THEN 1 ELSE 0 END), 0) AS handed_over_count,
                COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_count,
                COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total_shipments ELSE 0 END), 0) AS total_shipments
             FROM load_sheets
             WHERE merchant_id = ?",
            [$merchantId]
        );

        return [
            'load_sheets' => array_map([$this, 'formatLoadSheet'], $stmt->fetchAll(PDO::FETCH_ASSOC)),
            'summary' => [
                'total_sheets' => (int) ($summaryRow['total_sheets'] ?? 0),
                'generated_count' => (int) ($summaryRow['generated_count'] ?? 0),
                'handed_over_count' => (int) ($summaryRow['handed_over_count'] ?? 0),
                'cancelled_count' => (int) ($summaryRow['cancelled_count'] ?? 0),
                'total_shipments' => (int) ($summaryRow['total_shipments'] ?? 0),
            ],
            'pagination' => [
                'page' => $page,
                'per_page' => $perPage,
                'total' => $total,
                'total_pages' => max(1, (int) ceil($total / $perPage)),
            ],
        ];
    }

    public function getById(int $merchantId, int $id, ?Database $db = null): ?array
    {
        $conn = $db ?? $this->db;
        $row = $conn->fetchOne(
            'SELECT * FROM load_sheets WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        return $row !== null ? $this->loadDetail($conn, $merchantId, $row) : null;
    }

    public function getByNumber(int $merchantId, string $number): ?array
    {
        $row = $this->db->fetchOne(
            'SELECT * FROM load_sheets WHERE load_sheet_number = ? AND merchant_id = ? LIMIT 1',
            [trim($number), $merchantId]
        );

        return $row !== null ? $this->loadDetail($this->db, $merchantId, $row) : null;
    }

    /**
     * Cancel a generated/draft load sheet and release its shipments back to unassigned.
     *
     * @throws Throwable
     */
    public function cancel(int $merchantId, int $id): array
    {
        $existing = $this->db->fetchOne(
            'SELECT * FROM load_sheets WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$id, $merchantId]
        );

        if ($existing === null) {
            throw new DomainException('Load sheet not found.', 404);
        }

        if (!in_array((string) $existing['status'], ['draft', 'generated'], true)) {
            throw new DomainException('Only draft or generated load sheets can be cancelled.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $id) {
            $db->execute('DELETE FROM load_sheet_shipments WHERE load_sheet_id = ?', [$id]);
            $db->execute(
                "UPDATE load_sheets
                 SET status = 'cancelled',
                     total_shipments = 0,
                     total_pieces = 0,
                     total_weight = 0.00,
                     total_cod_amount = 0.00,
                     destinations_summary = NULL
                 WHERE id = ? AND merchant_id = ?",
                [$id, $merchantId]
            );

            $updated = $db->fetchOne('SELECT * FROM load_sheets WHERE id = ?', [$id]);
            return $this->formatLoadSheet($updated);
        });
    }

    /**
     * Automatically remove a cancelled shipment from any load sheet it belongs to,
     * then recalculate that load sheet's totals (or cancel it if now empty).
     * Must be called inside the shipment cancellation DB transaction.
     */
    public static function removeShipmentFromLoadSheets(Database $db, int $merchantId, int $shipmentId): ?string
    {
        $link = $db->fetchOne(
            'SELECT lss.id, lss.load_sheet_id, ls.load_sheet_number, ls.status
             FROM load_sheet_shipments lss
             INNER JOIN load_sheets ls ON ls.id = lss.load_sheet_id
             WHERE lss.shipment_id = ? AND ls.merchant_id = ?
             LIMIT 1',
            [$shipmentId, $merchantId]
        );

        if ($link === null) {
            return null;
        }

        $loadSheetId = (int) $link['load_sheet_id'];
        $db->execute('DELETE FROM load_sheet_shipments WHERE id = ?', [(int) $link['id']]);

        $remaining = $db->fetchAll(
            "SELECT s.quantity, s.weight, s.payment_type, s.cod_amount, s.delivery_city
             FROM load_sheet_shipments lss
             INNER JOIN shipments s ON s.id = lss.shipment_id
             WHERE lss.load_sheet_id = ? AND s.status != 'cancelled'",
            [$loadSheetId]
        );

        if (empty($remaining)) {
            $db->execute(
                "UPDATE load_sheets
                 SET total_shipments = 0,
                     total_pieces = 0,
                     total_weight = 0.00,
                     total_cod_amount = 0.00,
                     destinations_summary = NULL,
                     status = CASE WHEN status IN ('draft', 'generated') THEN 'cancelled' ELSE status END
                 WHERE id = ? AND merchant_id = ?",
                [$loadSheetId, $merchantId]
            );
        } else {
            $instance = new self($db);
            $totals = $instance->calculateTotals($remaining);
            $db->execute(
                'UPDATE load_sheets
                 SET total_shipments = ?,
                     total_pieces = ?,
                     total_weight = ?,
                     total_cod_amount = ?,
                     destinations_summary = ?
                 WHERE id = ? AND merchant_id = ?',
                [
                    $totals['total_shipments'],
                    $totals['total_pieces'],
                    $totals['total_weight'],
                    $totals['total_cod_amount'],
                    $totals['destinations_summary'],
                    $loadSheetId,
                    $merchantId,
                ]
            );
        }

        return (string) $link['load_sheet_number'];
    }

    private function loadDetail(Database $db, int $merchantId, array $row): array
    {
        $shipments = $db->fetchAll(
            'SELECT
                s.id,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.pickup_city,
                s.delivery_city,
                s.delivery_address,
                s.quantity,
                s.weight,
                s.payment_type,
                s.cod_amount,
                s.currency,
                s.status,
                s.created_at
             FROM load_sheet_shipments lss
             INNER JOIN shipments s ON s.id = lss.shipment_id
             WHERE lss.load_sheet_id = ? AND s.merchant_id = ?
             ORDER BY s.delivery_city ASC, s.tracking_number ASC',
            [(int) $row['id'], $merchantId]
        );

        return [
            'load_sheet' => $this->formatLoadSheet($row),
            'shipments' => array_map([$this, 'formatShipmentItem'], $shipments),
        ];
    }

    private function calculateTotals(array $shipments): array
    {
        $totalPieces = 0;
        $totalWeightMinor = 0;
        $totalCodMinor = 0;
        $cityCounts = [];

        foreach ($shipments as $s) {
            $totalPieces += (int) ($s['quantity'] ?? 1);
            $totalWeightMinor += (int) round(((float) ($s['weight'] ?? 0)) * 100);

            if (($s['payment_type'] ?? 'cod') === 'cod') {
                $totalCodMinor += (int) round(((float) ($s['cod_amount'] ?? 0)) * 100);
            }

            $city = trim((string) ($s['delivery_city'] ?? ''));
            if ($city !== '') {
                $cityCounts[$city] = ($cityCounts[$city] ?? 0) + 1;
            }
        }

        ksort($cityCounts);
        $destParts = [];
        foreach ($cityCounts as $city => $count) {
            $destParts[] = "{$city} ({$count})";
        }

        return [
            'total_shipments' => count($shipments),
            'total_pieces' => $totalPieces,
            'total_weight' => number_format($totalWeightMinor / 100, 2, '.', ''),
            'total_cod_amount' => number_format($totalCodMinor / 100, 2, '.', ''),
            'destinations_summary' => !empty($destParts) ? implode(', ', $destParts) : null,
        ];
    }

    private function formatLoadSheet(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'load_sheet_number' => (string) $row['load_sheet_number'],
            'total_shipments' => (int) $row['total_shipments'],
            'total_pieces' => (int) $row['total_pieces'],
            'total_weight' => round((float) $row['total_weight'], 2),
            'total_cod_amount' => round((float) $row['total_cod_amount'], 2),
            'destinations_summary' => $row['destinations_summary'],
            'currency' => (string) ($row['currency'] ?? 'PKR'),
            'status' => (string) $row['status'],
            'rider_name' => $row['rider_name'],
            'vehicle_number' => $row['vehicle_number'],
            'notes' => $row['notes'],
            'handed_over_at' => $row['handed_over_at'],
            'created_at' => (string) $row['created_at'],
            'updated_at' => (string) $row['updated_at'],
        ];
    }

    private function formatShipmentItem(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'tracking_number' => (string) $row['tracking_number'],
            'order_reference' => $row['order_reference'],
            'receiver_name' => (string) $row['receiver_name'],
            'receiver_phone' => (string) $row['receiver_phone'],
            'pickup_city' => (string) $row['pickup_city'],
            'delivery_city' => (string) $row['delivery_city'],
            'delivery_address' => (string) $row['delivery_address'],
            'quantity' => (int) $row['quantity'],
            'weight' => round((float) $row['weight'], 2),
            'payment_type' => (string) $row['payment_type'],
            'cod_amount' => round((float) $row['cod_amount'], 2),
            'currency' => (string) ($row['currency'] ?? 'PKR'),
            'status' => (string) $row['status'],
            'created_at' => (string) $row['created_at'],
        ];
    }

    private function generateNumber(): string
    {
        return sprintf('LS-%s-%s', date('Ymd'), strtoupper(bin2hex(random_bytes(3))));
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
