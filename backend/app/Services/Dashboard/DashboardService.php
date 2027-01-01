<?php

declare(strict_types=1);

namespace Service\Dashboard;

use Database;
use DateInterval;
use DatePeriod;
use DateTimeImmutable;
use PDO;
use Service\Finance\CreditLedgerService;

class DashboardService
{
    private const ALLOWED_RANGES = [7, 14, 30, 90];

    private const STATUS_ORDER = [
        'pending',
        'booked',
        'pickup_requested',
        'picked_up',
        'in_transit',
        'out_for_delivery',
        'delivered',
        'delivery_failed',
        'returned',
        'cancelled',
    ];

    public function __construct(private Database $db) {}

    /**
     * Gather all dashboard metrics, chart series, and recent activity
     * scoped strictly to the authenticated merchant.
     */
    public function getOverview(int $merchantId, int $days = 30): array
    {
        $rangeDays = in_array($days, self::ALLOWED_RANGES, true) ? $days : 30;

        $stats = $this->getStats($merchantId);
        $statusDistribution = $this->getStatusDistribution($merchantId);
        $shipmentsOverTime = $this->getShipmentsOverTime($merchantId, $rangeDays);
        $deliveryOutcome = $this->buildDeliveryOutcome($statusDistribution);

        return [
            'range_days' => $rangeDays,
            'stats' => $stats,
            'cod_overview' => $this->getCodOverview($merchantId),
            'credit_overview' => (new CreditLedgerService($this->db))->getSummary($merchantId),
            'needs_attention' => $this->getNeedsAttention($merchantId),
            'city_performance' => $this->getCityPerformance($merchantId),
            'charts' => [
                'shipments_over_time' => $shipmentsOverTime,
                'status_distribution' => $statusDistribution,
                'delivery_outcome' => $deliveryOutcome,
            ],
            'recent' => [
                'shipments' => $this->getRecentShipments($merchantId),
                'tracking_updates' => $this->getLatestTrackingUpdates($merchantId),
                'pickup_requests' => $this->getRecentPickupRequests($merchantId),
            ],
        ];
    }

    private function getStats(int $merchantId): array
    {
        $row = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_shipments,
                COALESCE(SUM(CASE WHEN status IN ('pending', 'booked', 'pickup_requested') THEN 1 ELSE 0 END), 0) AS pending_shipments,
                COALESCE(SUM(CASE WHEN status IN ('picked_up', 'in_transit', 'out_for_delivery') THEN 1 ELSE 0 END), 0) AS in_transit_shipments,
                COALESCE(SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered_shipments,
                COALESCE(SUM(CASE WHEN status IN ('returned', 'delivery_failed') THEN 1 ELSE 0 END), 0) AS returned_rto_shipments,
                COALESCE(SUM(CASE WHEN status = 'returned' THEN 1 ELSE 0 END), 0) AS returned_only_count,
                COALESCE(SUM(CASE WHEN status = 'delivery_failed' THEN 1 ELSE 0 END), 0) AS delivery_failed_count,
                COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_shipments,
                COALESCE(SUM(CASE WHEN payment_type = 'cod' AND status != 'cancelled' THEN cod_amount ELSE 0 END), 0) AS total_cod_amount,
                COALESCE(SUM(CASE WHEN payment_type = 'cod' AND status = 'delivered' THEN cod_amount ELSE 0 END), 0) AS delivered_cod_amount,
                MAX(currency) AS currency
            FROM shipments
            WHERE merchant_id = :merchant_id",
            ['merchant_id' => $merchantId]
        );

        $returnsRow = $this->db->fetchOne(
            'SELECT COUNT(*) AS total_returns
             FROM shipment_returns
             WHERE merchant_id = :merchant_id',
            ['merchant_id' => $merchantId]
        );

        $pickupsRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS pending_pickups
             FROM pickup_requests
             WHERE merchant_id = :merchant_id
             AND status IN ('pending', 'confirmed', 'assigned')",
            ['merchant_id' => $merchantId]
        );

        return [
            'total_shipments' => (int) ($row['total_shipments'] ?? 0),
            'pending_shipments' => (int) ($row['pending_shipments'] ?? 0),
            'in_transit_shipments' => (int) ($row['in_transit_shipments'] ?? 0),
            'delivered_shipments' => (int) ($row['delivered_shipments'] ?? 0),
            'returned_rto_shipments' => (int) ($row['returned_rto_shipments'] ?? 0),
            'returned_only_count' => (int) ($row['returned_only_count'] ?? 0),
            'delivery_failed_count' => (int) ($row['delivery_failed_count'] ?? 0),
            'cancelled_shipments' => (int) ($row['cancelled_shipments'] ?? 0),
            'total_cod_amount' => round((float) ($row['total_cod_amount'] ?? 0), 2),
            'delivered_cod_amount' => round((float) ($row['delivered_cod_amount'] ?? 0), 2),
            'total_returns' => (int) ($returnsRow['total_returns'] ?? 0),
            'pending_pickups' => (int) ($pickupsRow['pending_pickups'] ?? 0),
            'currency' => !empty($row['currency']) ? (string) $row['currency'] : 'PKR',
        ];
    }

    private function getStatusDistribution(int $merchantId): array
    {
        $rows = $this->db->fetchAll(
            'SELECT status, COUNT(*) AS count
             FROM shipments
             WHERE merchant_id = :merchant_id
             GROUP BY status',
            ['merchant_id' => $merchantId]
        );

        $counts = [];
        foreach ($rows as $row) {
            $counts[(string) $row['status']] = (int) $row['count'];
        }

        $total = array_sum($counts);
        $distribution = [];

        foreach (self::STATUS_ORDER as $status) {
            $count = $counts[$status] ?? 0;
            $distribution[] = [
                'status' => $status,
                'count' => $count,
                'percentage' => $total > 0 ? round(($count / $total) * 100, 1) : 0.0,
            ];
        }

        return $distribution;
    }

    private function getShipmentsOverTime(int $merchantId, int $days): array
    {
        $endDate = new DateTimeImmutable('today');
        $startDate = $endDate->sub(new DateInterval('P' . ($days - 1) . 'D'));

        $rows = $this->db->fetchAll(
            "SELECT
                DATE(created_at) AS day_date,
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered,
                COALESCE(SUM(CASE WHEN status IN ('delivery_failed', 'returned') THEN 1 ELSE 0 END), 0) AS failed_or_returned
             FROM shipments
             WHERE merchant_id = :merchant_id
               AND DATE(created_at) >= :start_date
               AND DATE(created_at) <= :end_date
             GROUP BY DATE(created_at)
             ORDER BY day_date ASC",
            [
                'merchant_id' => $merchantId,
                'start_date' => $startDate->format('Y-m-d'),
                'end_date' => $endDate->format('Y-m-d'),
            ]
        );

        $byDate = [];
        foreach ($rows as $row) {
            $byDate[(string) $row['day_date']] = [
                'total' => (int) $row['total'],
                'delivered' => (int) $row['delivered'],
                'failed_or_returned' => (int) $row['failed_or_returned'],
            ];
        }

        $series = [];
        $period = new DatePeriod($startDate, new DateInterval('P1D'), $endDate->add(new DateInterval('P1D')));

        foreach ($period as $date) {
            $isoDate = $date->format('Y-m-d');
            $entry = $byDate[$isoDate] ?? [
                'total' => 0,
                'delivered' => 0,
                'failed_or_returned' => 0,
            ];

            $series[] = [
                'date' => $isoDate,
                'label' => $date->format('M j'),
                'total' => $entry['total'],
                'delivered' => $entry['delivered'],
                'failed_or_returned' => $entry['failed_or_returned'],
            ];
        }

        return $series;
    }

    private function buildDeliveryOutcome(array $statusDistribution): array
    {
        $map = [];
        foreach ($statusDistribution as $item) {
            $map[$item['status']] = (int) $item['count'];
        }

        $delivered = $map['delivered'] ?? 0;
        $deliveryFailed = $map['delivery_failed'] ?? 0;
        $returned = $map['returned'] ?? 0;
        $cancelled = $map['cancelled'] ?? 0;
        $inProgress = ($map['pending'] ?? 0)
            + ($map['booked'] ?? 0)
            + ($map['pickup_requested'] ?? 0)
            + ($map['picked_up'] ?? 0)
            + ($map['in_transit'] ?? 0)
            + ($map['out_for_delivery'] ?? 0);

        $failureTotal = $deliveryFailed + $returned;
        $evaluatedTotal = $delivered + $failureTotal;

        $successRate = $evaluatedTotal > 0 ? round(($delivered / $evaluatedTotal) * 100, 1) : 0.0;
        $failureRate = $evaluatedTotal > 0 ? round(($failureTotal / $evaluatedTotal) * 100, 1) : 0.0;

        return [
            'delivered' => $delivered,
            'delivery_failed' => $deliveryFailed,
            'returned' => $returned,
            'failure_total' => $failureTotal,
            'cancelled' => $cancelled,
            'in_progress' => $inProgress,
            'evaluated_total' => $evaluatedTotal,
            'success_rate' => $successRate,
            'failure_rate' => $failureRate,
        ];
    }

    private function getRecentShipments(int $merchantId, int $limit = 6): array
    {
        $stmt = $this->db->pdo()->prepare(
            'SELECT
                id,
                tracking_number,
                order_reference,
                receiver_name,
                delivery_city,
                payment_type,
                cod_amount,
                currency,
                status,
                created_at
             FROM shipments
             WHERE merchant_id = :merchant_id
             ORDER BY created_at DESC, id DESC
             LIMIT :limit'
        );

        $stmt->bindValue(':merchant_id', $merchantId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'tracking_number' => (string) $row['tracking_number'],
            'order_reference' => $row['order_reference'],
            'receiver_name' => (string) $row['receiver_name'],
            'delivery_city' => (string) $row['delivery_city'],
            'payment_type' => (string) $row['payment_type'],
            'cod_amount' => round((float) $row['cod_amount'], 2),
            'currency' => (string) $row['currency'],
            'status' => (string) $row['status'],
            'created_at' => (string) $row['created_at'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    private function getLatestTrackingUpdates(int $merchantId, int $limit = 6): array
    {
        $stmt = $this->db->pdo()->prepare(
            'SELECT
                se.id,
                se.shipment_id,
                s.tracking_number,
                se.event_type,
                se.description,
                se.location,
                se.status,
                se.event_source,
                se.event_time
             FROM shipment_events se
             INNER JOIN shipments s ON s.id = se.shipment_id AND s.merchant_id = :s_merchant_id
             WHERE se.merchant_id = :se_merchant_id
             ORDER BY se.event_time DESC, se.id DESC
             LIMIT :limit'
        );

        $stmt->bindValue(':s_merchant_id', $merchantId, PDO::PARAM_INT);
        $stmt->bindValue(':se_merchant_id', $merchantId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'shipment_id' => (int) $row['shipment_id'],
            'tracking_number' => (string) $row['tracking_number'],
            'event_type' => (string) $row['event_type'],
            'description' => (string) $row['description'],
            'location' => $row['location'],
            'status' => (string) $row['status'],
            'event_source' => (string) $row['event_source'],
            'event_time' => (string) $row['event_time'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    private function getRecentPickupRequests(int $merchantId, int $limit = 6): array
    {
        $stmt = $this->db->pdo()->prepare(
            'SELECT
                id,
                pickup_reference,
                pickup_contact_name,
                pickup_city,
                requested_date,
                preferred_time,
                total_parcels,
                status,
                created_at
             FROM pickup_requests
             WHERE merchant_id = :merchant_id
             ORDER BY created_at DESC, id DESC
             LIMIT :limit'
        );

        $stmt->bindValue(':merchant_id', $merchantId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(static fn(array $row): array => [
            'id' => (int) $row['id'],
            'pickup_reference' => (string) $row['pickup_reference'],
            'pickup_contact_name' => (string) $row['pickup_contact_name'],
            'pickup_city' => (string) $row['pickup_city'],
            'requested_date' => (string) $row['requested_date'],
            'preferred_time' => $row['preferred_time'],
            'total_parcels' => (int) $row['total_parcels'],
            'status' => (string) $row['status'],
            'created_at' => (string) $row['created_at'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    private function getCodOverview(int $merchantId): array
    {
        $unsettled = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS cnt,
                COALESCE(SUM(expected_amount), 0) AS amount
             FROM cod_collections
             WHERE merchant_id = ? AND status IN ('pending', 'collected', 'partially_collected')",
            [$merchantId]
        );

        $settledMonth = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS cnt,
                COALESCE(SUM(net_payable_amount), 0) AS amount
             FROM settlements
             WHERE merchant_id = ?
               AND status = 'paid'
               AND YEAR(COALESCE(paid_at, updated_at)) = YEAR(CURDATE())
               AND MONTH(COALESCE(paid_at, updated_at)) = MONTH(CURDATE())",
            [$merchantId]
        );

        $lastPayout = $this->db->fetchOne(
            "SELECT settlement_reference, net_payable_amount, paid_at
             FROM settlements
             WHERE merchant_id = ? AND status = 'paid'
             ORDER BY paid_at DESC, id DESC
             LIMIT 1",
            [$merchantId]
        );

        return [
            'unsettled_cod' => round((float) ($unsettled['amount'] ?? 0), 2),
            'unsettled_count' => (int) ($unsettled['cnt'] ?? 0),
            'settled_this_month' => round((float) ($settledMonth['amount'] ?? 0), 2),
            'settled_this_month_count' => (int) ($settledMonth['cnt'] ?? 0),
            'last_payout_amount' => $lastPayout ? round((float) $lastPayout['net_payable_amount'], 2) : 0.0,
            'last_payout_date' => $lastPayout['paid_at'] ?? null,
            'last_payout_reference' => $lastPayout['settlement_reference'] ?? null,
        ];
    }

    private function getNeedsAttention(int $merchantId): array
    {
        $pendingAdvice = (int) ($this->db->fetchOne(
            "SELECT COUNT(*) AS c FROM shipper_advices WHERE merchant_id = ? AND status = 'pending'",
            [$merchantId]
        )['c'] ?? 0);

        $unassignedLoadSheets = (int) ($this->db->fetchOne(
            "SELECT COUNT(*) AS c
             FROM shipments s
             LEFT JOIN load_sheet_shipments lss ON lss.shipment_id = s.id
             WHERE s.merchant_id = ? AND s.status = 'booked' AND lss.id IS NULL",
            [$merchantId]
        )['c'] ?? 0);

        $overdueInvoices = (int) ($this->db->fetchOne(
            "SELECT COUNT(*) AS c
             FROM credit_invoices
             WHERE merchant_id = ? AND status IN ('issued', 'partially_paid', 'overdue') AND due_date < CURDATE()",
            [$merchantId]
        )['c'] ?? 0);

        $unreadComplaints = (int) ($this->db->fetchOne(
            "SELECT COUNT(*) AS c
             FROM complaint_tickets
             WHERE merchant_id = ? AND has_unread_support_reply = 1",
            [$merchantId]
        )['c'] ?? 0);

        return [
            'pending_advice' => $pendingAdvice,
            'unassigned_load_sheet_shipments' => $unassignedLoadSheets,
            'overdue_credit_invoices' => $overdueInvoices,
            'unread_complaint_replies' => $unreadComplaints,
        ];
    }

    private function getCityPerformance(int $merchantId, int $limit = 6): array
    {
        $stmt = $this->db->pdo()->prepare(
            "SELECT
                delivery_city AS city,
                COUNT(*) AS total,
                SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
                SUM(CASE WHEN status IN ('returned', 'delivery_failed') THEN 1 ELSE 0 END) AS returned
             FROM shipments
             WHERE merchant_id = :merchant_id AND status != 'cancelled'
             GROUP BY delivery_city
             ORDER BY total DESC
             LIMIT :limit"
        );
        $stmt->bindValue(':merchant_id', $merchantId, PDO::PARAM_INT);
        $stmt->bindValue(':limit', $limit, PDO::PARAM_INT);
        $stmt->execute();

        return array_map(static function (array $row): array {
            $delivered = (int) $row['delivered'];
            $returned = (int) $row['returned'];
            $evaluated = $delivered + $returned;
            return [
                'city' => (string) $row['city'],
                'total' => (int) $row['total'],
                'delivered' => $delivered,
                'returned' => $returned,
                'success_rate' => $evaluated > 0 ? round(($delivered / $evaluated) * 100, 1) : 0.0,
            ];
        }, $stmt->fetchAll(PDO::FETCH_ASSOC));
    }
}
