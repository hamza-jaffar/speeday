<?php

declare(strict_types=1);

namespace Service\Report;

use Database;
use DateInterval;
use DatePeriod;
use DateTimeImmutable;
use InvalidArgumentException;
use PDO;

class ReportService
{
    private const MAX_EXPORT_ROWS = 5000;

    private const ALLOWED_SHIPMENT_STATUSES = [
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

    private const ALLOWED_PAYMENT_TYPES = ['cod', 'prepaid'];

    private const ALLOWED_RETURN_STATUSES = [
        'requested',
        'approved',
        'in_transit',
        'received',
        'rejected',
        'cancelled',
    ];

    private const ALLOWED_RETURN_TYPES = ['rto', 'merchant_requested'];

    private const ALLOWED_COD_STATUSES = [
        'pending',
        'collected',
        'partially_collected',
        'failed',
        'reversed',
    ];

    public function __construct(private Database $db) {}

    // -------------------------------------------------------------------------
    // 1. Shipment Reports
    // -------------------------------------------------------------------------

    public function getShipmentReport(int $merchantId, array $filters = []): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(5, (int) ($filters['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        [$whereSql, $params] = $this->buildShipmentWhere($merchantId, $filters);

        // Summary KPIs
        $summaryRow = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_shipments,
                COALESCE(SUM(CASE WHEN s.status IN ('pending', 'booked', 'pickup_requested') THEN 1 ELSE 0 END), 0) AS pending_count,
                COALESCE(SUM(CASE WHEN s.status IN ('picked_up', 'in_transit', 'out_for_delivery') THEN 1 ELSE 0 END), 0) AS in_transit_count,
                COALESCE(SUM(CASE WHEN s.status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered_count,
                COALESCE(SUM(CASE WHEN s.status IN ('delivery_failed', 'returned') THEN 1 ELSE 0 END), 0) AS rto_failed_count,
                COALESCE(SUM(CASE WHEN s.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_count,
                COALESCE(SUM(CASE WHEN s.payment_type = 'cod' AND s.status != 'cancelled' THEN s.cod_amount ELSE 0 END), 0) AS total_cod_amount,
                COALESCE(SUM(CASE WHEN s.status != 'cancelled' THEN s.total_charges ELSE 0 END), 0) AS total_charges,
                COALESCE(SUM(CASE WHEN s.status != 'cancelled' THEN s.weight ELSE 0 END), 0) AS total_weight,
                COALESCE(SUM(CASE WHEN s.status != 'cancelled' THEN s.quantity ELSE 0 END), 0) AS total_pieces,
                MAX(s.currency) AS currency
             FROM shipments s
             WHERE {$whereSql}",
            $params
        );

        $totalRows = (int) ($summaryRow['total_shipments'] ?? 0);

        // Status breakdown
        $statusRows = $this->db->fetchAll(
            "SELECT s.status, COUNT(*) AS count, COALESCE(SUM(s.cod_amount), 0) AS cod_amount
             FROM shipments s
             WHERE {$whereSql}
             GROUP BY s.status
             ORDER BY count DESC",
            $params
        );

        $statusBreakdown = array_map(static fn(array $r): array => [
            'status' => (string) $r['status'],
            'count' => (int) $r['count'],
            'percentage' => $totalRows > 0 ? round(((int) $r['count'] / $totalRows) * 100, 1) : 0.0,
            'cod_amount' => round((float) $r['cod_amount'], 2),
        ], $statusRows);

        // Top destination cities
        $cityRows = $this->db->fetchAll(
            "SELECT
                s.delivery_city AS city,
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN s.status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered,
                COALESCE(SUM(CASE WHEN s.status IN ('delivery_failed', 'returned') THEN 1 ELSE 0 END), 0) AS failed_or_returned,
                COALESCE(SUM(CASE WHEN s.payment_type = 'cod' AND s.status != 'cancelled' THEN s.cod_amount ELSE 0 END), 0) AS cod_amount
             FROM shipments s
             WHERE {$whereSql}
             GROUP BY s.delivery_city
             ORDER BY total DESC
             LIMIT 10",
            $params
        );

        $topCities = array_map(static fn(array $r): array => [
            'city' => (string) $r['city'],
            'total' => (int) $r['total'],
            'delivered' => (int) $r['delivered'],
            'failed_or_returned' => (int) $r['failed_or_returned'],
            'cod_amount' => round((float) $r['cod_amount'], 2),
        ], $cityRows);

        // Paginated rows
        $stmt = $this->db->pdo()->prepare(
            "SELECT
                s.id,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.pickup_city,
                s.delivery_city,
                s.payment_type,
                s.cod_amount,
                s.shipping_charges,
                s.fuel_charges,
                s.other_charges,
                s.total_charges,
                s.weight,
                s.quantity,
                s.currency,
                s.status,
                s.created_at,
                s.updated_at
             FROM shipments s
             WHERE {$whereSql}
             ORDER BY s.created_at DESC, s.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $shipments = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'tracking_number' => (string) $r['tracking_number'],
            'order_reference' => $r['order_reference'],
            'receiver_name' => (string) $r['receiver_name'],
            'receiver_phone' => (string) $r['receiver_phone'],
            'pickup_city' => (string) $r['pickup_city'],
            'delivery_city' => (string) $r['delivery_city'],
            'payment_type' => (string) $r['payment_type'],
            'cod_amount' => round((float) $r['cod_amount'], 2),
            'shipping_charges' => round((float) $r['shipping_charges'], 2),
            'fuel_charges' => round((float) $r['fuel_charges'], 2),
            'other_charges' => round((float) $r['other_charges'], 2),
            'total_charges' => round((float) $r['total_charges'], 2),
            'weight' => round((float) $r['weight'], 2),
            'quantity' => (int) $r['quantity'],
            'currency' => (string) $r['currency'],
            'status' => (string) $r['status'],
            'created_at' => (string) $r['created_at'],
            'updated_at' => (string) $r['updated_at'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'summary' => [
                'total_shipments' => $totalRows,
                'pending_count' => (int) ($summaryRow['pending_count'] ?? 0),
                'in_transit_count' => (int) ($summaryRow['in_transit_count'] ?? 0),
                'delivered_count' => (int) ($summaryRow['delivered_count'] ?? 0),
                'rto_failed_count' => (int) ($summaryRow['rto_failed_count'] ?? 0),
                'cancelled_count' => (int) ($summaryRow['cancelled_count'] ?? 0),
                'total_cod_amount' => round((float) ($summaryRow['total_cod_amount'] ?? 0), 2),
                'total_charges' => round((float) ($summaryRow['total_charges'] ?? 0), 2),
                'total_weight' => round((float) ($summaryRow['total_weight'] ?? 0), 2),
                'total_pieces' => (int) ($summaryRow['total_pieces'] ?? 0),
                'currency' => !empty($summaryRow['currency']) ? (string) $summaryRow['currency'] : 'PKR',
            ],
            'status_breakdown' => $statusBreakdown,
            'top_cities' => $topCities,
            'cities' => $this->getMerchantCities($merchantId),
            'shipments' => $shipments,
            'pagination' => $this->buildPagination($totalRows, $page, $perPage),
        ];
    }

    // -------------------------------------------------------------------------
    // 2. Delivery Performance Report
    // -------------------------------------------------------------------------

    public function getDeliveryPerformanceReport(int $merchantId, array $filters = []): array
    {
        $dateFrom = $this->sanitizeDate($filters['date_from'] ?? null);
        $dateTo = $this->sanitizeDate($filters['date_to'] ?? null);

        [$whereSql, $params] = $this->buildShipmentWhere($merchantId, [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'city' => $filters['city'] ?? null,
            'payment_type' => $filters['payment_type'] ?? null,
        ]);

        // Overall KPIs
        $kpiRow = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_shipments,
                COALESCE(SUM(CASE WHEN s.status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered,
                COALESCE(SUM(CASE WHEN s.status = 'delivery_failed' THEN 1 ELSE 0 END), 0) AS delivery_failed,
                COALESCE(SUM(CASE WHEN s.status = 'returned' THEN 1 ELSE 0 END), 0) AS returned,
                COALESCE(SUM(CASE WHEN s.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled,
                COALESCE(SUM(CASE WHEN s.status IN ('pending', 'booked', 'pickup_requested', 'picked_up', 'in_transit', 'out_for_delivery') THEN 1 ELSE 0 END), 0) AS in_progress,
                COALESCE(SUM(CASE WHEN s.status = 'delivered' AND s.payment_type = 'cod' THEN s.cod_amount ELSE 0 END), 0) AS delivered_cod,
                MAX(s.currency) AS currency
             FROM shipments s
             WHERE {$whereSql}",
            $params
        );

        $totalShipments = (int) ($kpiRow['total_shipments'] ?? 0);
        $delivered = (int) ($kpiRow['delivered'] ?? 0);
        $deliveryFailed = (int) ($kpiRow['delivery_failed'] ?? 0);
        $returned = (int) ($kpiRow['returned'] ?? 0);
        $cancelled = (int) ($kpiRow['cancelled'] ?? 0);
        $inProgress = (int) ($kpiRow['in_progress'] ?? 0);
        $failureTotal = $deliveryFailed + $returned;
        $evaluated = $delivered + $failureTotal;

        // Average delivery time (hours) from recorded delivered events ONLY
        $avgDeliveryRow = $this->db->fetchOne(
            "SELECT AVG(TIMESTAMPDIFF(SECOND, s.created_at, de.delivered_at)) / 3600 AS avg_hours
             FROM shipments s
             INNER JOIN (
                SELECT shipment_id, MIN(event_time) AS delivered_at
                FROM shipment_events
                WHERE merchant_id = :ev_merchant_id AND status = 'delivered'
                GROUP BY shipment_id
             ) de ON de.shipment_id = s.id
             WHERE {$whereSql}
               AND s.status = 'delivered'
               AND de.delivered_at >= s.created_at",
            array_merge($params, ['ev_merchant_id' => $merchantId])
        );

        $avgDeliveryHours = $avgDeliveryRow['avg_hours'] !== null
            ? round((float) $avgDeliveryRow['avg_hours'], 1)
            : null;

        // Daily trend series
        $dailyRows = $this->db->fetchAll(
            "SELECT
                DATE(s.created_at) AS day_date,
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN s.status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered,
                COALESCE(SUM(CASE WHEN s.status = 'delivery_failed' THEN 1 ELSE 0 END), 0) AS failed,
                COALESCE(SUM(CASE WHEN s.status = 'returned' THEN 1 ELSE 0 END), 0) AS returned
             FROM shipments s
             WHERE {$whereSql}
             GROUP BY DATE(s.created_at)
             ORDER BY day_date ASC",
            $params
        );

        $dailyTrend = $this->fillDailyPerformanceSeries($dailyRows, $dateFrom, $dateTo);

        // City-wise performance breakdown
        $cityRows = $this->db->fetchAll(
            "SELECT
                s.delivery_city AS city,
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN s.status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered,
                COALESCE(SUM(CASE WHEN s.status = 'delivery_failed' THEN 1 ELSE 0 END), 0) AS delivery_failed,
                COALESCE(SUM(CASE WHEN s.status = 'returned' THEN 1 ELSE 0 END), 0) AS returned,
                COALESCE(SUM(CASE WHEN s.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled,
                COALESCE(SUM(CASE WHEN s.status IN ('pending', 'booked', 'pickup_requested', 'picked_up', 'in_transit', 'out_for_delivery') THEN 1 ELSE 0 END), 0) AS in_progress,
                COALESCE(SUM(CASE WHEN s.payment_type = 'cod' AND s.status != 'cancelled' THEN s.cod_amount ELSE 0 END), 0) AS total_cod,
                AVG(CASE WHEN s.status = 'delivered' AND de.delivered_at >= s.created_at THEN TIMESTAMPDIFF(SECOND, s.created_at, de.delivered_at) / 3600 ELSE NULL END) AS avg_hours
             FROM shipments s
             LEFT JOIN (
                SELECT shipment_id, MIN(event_time) AS delivered_at
                FROM shipment_events
                WHERE merchant_id = :ev_merchant_id AND status = 'delivered'
                GROUP BY shipment_id
             ) de ON de.shipment_id = s.id
             WHERE {$whereSql}
             GROUP BY s.delivery_city
             ORDER BY total DESC",
            array_merge($params, ['ev_merchant_id' => $merchantId])
        );

        $cityPerformance = array_map(static function (array $r): array {
            $cDelivered = (int) $r['delivered'];
            $cFailed = (int) $r['delivery_failed'];
            $cReturned = (int) $r['returned'];
            $cTotal = (int) $r['total'];
            $cEvaluated = $cDelivered + $cFailed + $cReturned;

            return [
                'city' => (string) $r['city'],
                'total' => $cTotal,
                'delivered' => $cDelivered,
                'delivery_failed' => $cFailed,
                'returned' => $cReturned,
                'cancelled' => (int) $r['cancelled'],
                'in_progress' => (int) $r['in_progress'],
                'evaluated' => $cEvaluated,
                'success_rate' => $cEvaluated > 0 ? round(($cDelivered / $cEvaluated) * 100, 1) : 0.0,
                'rto_rate' => $cEvaluated > 0 ? round((($cReturned + $cFailed) / $cEvaluated) * 100, 1) : 0.0,
                'total_cod' => round((float) $r['total_cod'], 2),
                'avg_delivery_hours' => $r['avg_hours'] !== null ? round((float) $r['avg_hours'], 1) : null,
            ];
        }, $cityRows);

        // Payment type breakdown (COD vs Prepaid)
        $paymentRows = $this->db->fetchAll(
            "SELECT
                s.payment_type,
                COUNT(*) AS total,
                COALESCE(SUM(CASE WHEN s.status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered,
                COALESCE(SUM(CASE WHEN s.status IN ('delivery_failed', 'returned') THEN 1 ELSE 0 END), 0) AS failed_or_returned,
                COALESCE(SUM(CASE WHEN s.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled
             FROM shipments s
             WHERE {$whereSql}
             GROUP BY s.payment_type",
            $params
        );

        $paymentBreakdown = array_map(static function (array $r): array {
            $pDelivered = (int) $r['delivered'];
            $pFailed = (int) $r['failed_or_returned'];
            $pEval = $pDelivered + $pFailed;

            return [
                'payment_type' => (string) $r['payment_type'],
                'total' => (int) $r['total'],
                'delivered' => $pDelivered,
                'failed_or_returned' => $pFailed,
                'cancelled' => (int) $r['cancelled'],
                'success_rate' => $pEval > 0 ? round(($pDelivered / $pEval) * 100, 1) : 0.0,
                'rto_rate' => $pEval > 0 ? round(($pFailed / $pEval) * 100, 1) : 0.0,
            ];
        }, $paymentRows);

        return [
            'summary' => [
                'total_shipments' => $totalShipments,
                'evaluated' => $evaluated,
                'delivered' => $delivered,
                'delivery_failed' => $deliveryFailed,
                'returned' => $returned,
                'failure_total' => $failureTotal,
                'cancelled' => $cancelled,
                'in_progress' => $inProgress,
                'success_rate' => $evaluated > 0 ? round(($delivered / $evaluated) * 100, 1) : 0.0,
                'failure_rate' => $evaluated > 0 ? round(($failureTotal / $evaluated) * 100, 1) : 0.0,
                'rto_rate' => $evaluated > 0 ? round(($returned / $evaluated) * 100, 1) : 0.0,
                'cancellation_rate' => $totalShipments > 0 ? round(($cancelled / $totalShipments) * 100, 1) : 0.0,
                'avg_delivery_hours' => $avgDeliveryHours,
                'delivered_cod' => round((float) ($kpiRow['delivered_cod'] ?? 0), 2),
                'currency' => !empty($kpiRow['currency']) ? (string) $kpiRow['currency'] : 'PKR',
            ],
            'daily_trend' => $dailyTrend,
            'city_performance' => $cityPerformance,
            'payment_breakdown' => $paymentBreakdown,
            'cities' => $this->getMerchantCities($merchantId),
        ];
    }

    // -------------------------------------------------------------------------
    // 3. RTO / Returns Report
    // -------------------------------------------------------------------------

    public function getRtoReport(int $merchantId, array $filters = []): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(5, (int) ($filters['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        [$whereSql, $params] = $this->buildRtoWhere($merchantId, $filters);

        // Total shipments in the same date range for RTO rate calculation
        $shipmentWhere = ['merchant_id = :m_id'];
        $shipmentParams = ['m_id' => $merchantId];
        $dateFrom = $this->sanitizeDate($filters['date_from'] ?? null);
        $dateTo = $this->sanitizeDate($filters['date_to'] ?? null);
        if ($dateFrom !== null) {
            $shipmentWhere[] = 'DATE(created_at) >= :sd_from';
            $shipmentParams['sd_from'] = $dateFrom;
        }
        if ($dateTo !== null) {
            $shipmentWhere[] = 'DATE(created_at) <= :sd_to';
            $shipmentParams['sd_to'] = $dateTo;
        }
        $totalShipmentsRow = $this->db->fetchOne(
            'SELECT COUNT(*) AS total FROM shipments WHERE ' . implode(' AND ', $shipmentWhere),
            $shipmentParams
        );
        $totalShipmentsInPeriod = (int) ($totalShipmentsRow['total'] ?? 0);

        // Summary KPIs
        $summaryRow = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_returns,
                COALESCE(SUM(CASE WHEN sr.return_type = 'rto' THEN 1 ELSE 0 END), 0) AS rto_count,
                COALESCE(SUM(CASE WHEN sr.return_type = 'merchant_requested' THEN 1 ELSE 0 END), 0) AS merchant_requested_count,
                COALESCE(SUM(CASE WHEN sr.status = 'requested' THEN 1 ELSE 0 END), 0) AS requested_count,
                COALESCE(SUM(CASE WHEN sr.status = 'approved' THEN 1 ELSE 0 END), 0) AS approved_count,
                COALESCE(SUM(CASE WHEN sr.status = 'in_transit' THEN 1 ELSE 0 END), 0) AS in_transit_count,
                COALESCE(SUM(CASE WHEN sr.status = 'received' THEN 1 ELSE 0 END), 0) AS received_count,
                COALESCE(SUM(CASE WHEN sr.status = 'rejected' THEN 1 ELSE 0 END), 0) AS rejected_count,
                COALESCE(SUM(CASE WHEN sr.status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_count,
                COALESCE(SUM(CASE WHEN s.payment_type = 'cod' THEN s.cod_amount ELSE 0 END), 0) AS cod_at_risk,
                COALESCE(SUM(s.total_charges), 0) AS total_shipping_charges,
                MAX(s.currency) AS currency
             FROM shipment_returns sr
             INNER JOIN shipments s ON s.id = sr.shipment_id AND s.merchant_id = sr.merchant_id
             WHERE {$whereSql}",
            $params
        );

        $totalReturns = (int) ($summaryRow['total_returns'] ?? 0);

        // Reason breakdown
        $reasonRows = $this->db->fetchAll(
            "SELECT
                TRIM(sr.reason) AS reason,
                COUNT(*) AS count,
                COALESCE(SUM(CASE WHEN s.payment_type = 'cod' THEN s.cod_amount ELSE 0 END), 0) AS cod_at_risk
             FROM shipment_returns sr
             INNER JOIN shipments s ON s.id = sr.shipment_id AND s.merchant_id = sr.merchant_id
             WHERE {$whereSql}
             GROUP BY TRIM(sr.reason)
             ORDER BY count DESC
             LIMIT 10",
            $params
        );

        $reasonBreakdown = array_map(static fn(array $r): array => [
            'reason' => (string) $r['reason'],
            'count' => (int) $r['count'],
            'percentage' => $totalReturns > 0 ? round(((int) $r['count'] / $totalReturns) * 100, 1) : 0.0,
            'cod_at_risk' => round((float) $r['cod_at_risk'], 2),
        ], $reasonRows);

        // City breakdown
        $cityRows = $this->db->fetchAll(
            "SELECT
                s.delivery_city AS city,
                COUNT(*) AS total_returns,
                COALESCE(SUM(CASE WHEN sr.return_type = 'rto' THEN 1 ELSE 0 END), 0) AS rto_count,
                COALESCE(SUM(CASE WHEN s.payment_type = 'cod' THEN s.cod_amount ELSE 0 END), 0) AS cod_at_risk
             FROM shipment_returns sr
             INNER JOIN shipments s ON s.id = sr.shipment_id AND s.merchant_id = sr.merchant_id
             WHERE {$whereSql}
             GROUP BY s.delivery_city
             ORDER BY total_returns DESC
             LIMIT 10",
            $params
        );

        $cityBreakdown = array_map(static fn(array $r): array => [
            'city' => (string) $r['city'],
            'total_returns' => (int) $r['total_returns'],
            'rto_count' => (int) $r['rto_count'],
            'cod_at_risk' => round((float) $r['cod_at_risk'], 2),
        ], $cityRows);

        // Paginated rows
        $stmt = $this->db->pdo()->prepare(
            "SELECT
                sr.id,
                sr.return_reference,
                sr.return_type,
                sr.reason,
                sr.status,
                sr.requested_at,
                sr.completed_at,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.delivery_city,
                s.payment_type,
                s.cod_amount,
                s.total_charges,
                s.currency,
                s.status AS shipment_status
             FROM shipment_returns sr
             INNER JOIN shipments s ON s.id = sr.shipment_id AND s.merchant_id = sr.merchant_id
             WHERE {$whereSql}
             ORDER BY sr.requested_at DESC, sr.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $returns = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'return_reference' => (string) $r['return_reference'],
            'return_type' => (string) $r['return_type'],
            'reason' => (string) $r['reason'],
            'status' => (string) $r['status'],
            'requested_at' => (string) $r['requested_at'],
            'completed_at' => $r['completed_at'],
            'tracking_number' => (string) $r['tracking_number'],
            'order_reference' => $r['order_reference'],
            'receiver_name' => (string) $r['receiver_name'],
            'receiver_phone' => (string) $r['receiver_phone'],
            'delivery_city' => (string) $r['delivery_city'],
            'payment_type' => (string) $r['payment_type'],
            'cod_amount' => round((float) $r['cod_amount'], 2),
            'total_charges' => round((float) $r['total_charges'], 2),
            'currency' => (string) $r['currency'],
            'shipment_status' => (string) $r['shipment_status'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'summary' => [
                'total_returns' => $totalReturns,
                'total_shipments_in_period' => $totalShipmentsInPeriod,
                'rto_rate' => $totalShipmentsInPeriod > 0
                    ? round(($totalReturns / $totalShipmentsInPeriod) * 100, 1)
                    : 0.0,
                'rto_count' => (int) ($summaryRow['rto_count'] ?? 0),
                'merchant_requested_count' => (int) ($summaryRow['merchant_requested_count'] ?? 0),
                'requested_count' => (int) ($summaryRow['requested_count'] ?? 0),
                'approved_count' => (int) ($summaryRow['approved_count'] ?? 0),
                'in_transit_count' => (int) ($summaryRow['in_transit_count'] ?? 0),
                'received_count' => (int) ($summaryRow['received_count'] ?? 0),
                'rejected_count' => (int) ($summaryRow['rejected_count'] ?? 0),
                'cancelled_count' => (int) ($summaryRow['cancelled_count'] ?? 0),
                'cod_at_risk' => round((float) ($summaryRow['cod_at_risk'] ?? 0), 2),
                'total_shipping_charges' => round((float) ($summaryRow['total_shipping_charges'] ?? 0), 2),
                'currency' => !empty($summaryRow['currency']) ? (string) $summaryRow['currency'] : 'PKR',
            ],
            'reason_breakdown' => $reasonBreakdown,
            'city_breakdown' => $cityBreakdown,
            'cities' => $this->getMerchantCities($merchantId),
            'returns' => $returns,
            'pagination' => $this->buildPagination($totalReturns, $page, $perPage),
        ];
    }

    // -------------------------------------------------------------------------
    // 4. COD Report
    // -------------------------------------------------------------------------

    public function getCodReport(int $merchantId, array $filters = []): array
    {
        $page = max(1, (int) ($filters['page'] ?? 1));
        $perPage = min(100, max(5, (int) ($filters['per_page'] ?? 20)));
        $offset = ($page - 1) * $perPage;

        $dateFrom = $this->sanitizeDate($filters['date_from'] ?? null);
        $dateTo = $this->sanitizeDate($filters['date_to'] ?? null);

        [$whereSql, $params] = $this->buildCodWhere($merchantId, $filters);

        // Summary KPIs
        $summaryRow = $this->db->fetchOne(
            "SELECT
                COUNT(*) AS total_count,
                COALESCE(SUM(cc.expected_amount), 0) AS total_expected,
                COALESCE(SUM(cc.collected_amount), 0) AS total_collected,
                COALESCE(SUM(CASE WHEN cc.status = 'pending' THEN cc.expected_amount ELSE 0 END), 0) AS pending_amount,
                COALESCE(SUM(CASE WHEN cc.status IN ('failed', 'reversed') THEN cc.expected_amount ELSE 0 END), 0) AS failed_reversed_amount,
                COALESCE(SUM(CASE WHEN cc.status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_count,
                COALESCE(SUM(CASE WHEN cc.status = 'collected' THEN 1 ELSE 0 END), 0) AS collected_count,
                COALESCE(SUM(CASE WHEN cc.status = 'partially_collected' THEN 1 ELSE 0 END), 0) AS partially_collected_count,
                COALESCE(SUM(CASE WHEN cc.status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_count,
                COALESCE(SUM(CASE WHEN cc.status = 'reversed' THEN 1 ELSE 0 END), 0) AS reversed_count,
                MAX(s.currency) AS currency
             FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id AND s.merchant_id = cc.merchant_id
             WHERE {$whereSql}",
            $params
        );

        // Settlements summary in the same period
        $settleWhere = ['merchant_id = :st_merchant_id', "status = 'paid'"];
        $settleParams = ['st_merchant_id' => $merchantId];
        if ($dateFrom !== null) {
            $settleWhere[] = 'DATE(COALESCE(paid_at, created_at)) >= :st_from';
            $settleParams['st_from'] = $dateFrom;
        }
        if ($dateTo !== null) {
            $settleWhere[] = 'DATE(COALESCE(paid_at, created_at)) <= :st_to';
            $settleParams['st_to'] = $dateTo;
        }
        $settlementRow = $this->db->fetchOne(
            'SELECT
                COALESCE(SUM(gross_cod_amount), 0) AS gross_settled,
                COALESCE(SUM(shipping_charges + other_charges), 0) AS shipping_deductions,
                COALESCE(SUM(net_payable_amount), 0) AS net_settled,
                COUNT(*) AS paid_settlements_count
             FROM settlements
             WHERE ' . implode(' AND ', $settleWhere),
            $settleParams
        );

        $totalCount = (int) ($summaryRow['total_count'] ?? 0);
        $totalExpected = round((float) ($summaryRow['total_expected'] ?? 0), 2);
        $totalCollected = round((float) ($summaryRow['total_collected'] ?? 0), 2);
        $collectionRate = $totalExpected > 0 ? round(($totalCollected / $totalExpected) * 100, 1) : 0.0;

        // Status breakdown
        $statusRows = $this->db->fetchAll(
            "SELECT
                cc.status,
                COUNT(*) AS count,
                COALESCE(SUM(cc.expected_amount), 0) AS expected_amount,
                COALESCE(SUM(cc.collected_amount), 0) AS collected_amount
             FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id AND s.merchant_id = cc.merchant_id
             WHERE {$whereSql}
             GROUP BY cc.status
             ORDER BY count DESC",
            $params
        );

        $statusBreakdown = array_map(static fn(array $r): array => [
            'status' => (string) $r['status'],
            'count' => (int) $r['count'],
            'expected_amount' => round((float) $r['expected_amount'], 2),
            'collected_amount' => round((float) $r['collected_amount'], 2),
            'percentage' => $totalCount > 0 ? round(((int) $r['count'] / $totalCount) * 100, 1) : 0.0,
        ], $statusRows);

        // City breakdown
        $cityRows = $this->db->fetchAll(
            "SELECT
                s.delivery_city AS city,
                COUNT(*) AS count,
                COALESCE(SUM(cc.expected_amount), 0) AS expected_amount,
                COALESCE(SUM(cc.collected_amount), 0) AS collected_amount,
                COALESCE(SUM(CASE WHEN cc.status = 'pending' THEN cc.expected_amount ELSE 0 END), 0) AS pending_amount
             FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id AND s.merchant_id = cc.merchant_id
             WHERE {$whereSql}
             GROUP BY s.delivery_city
             ORDER BY expected_amount DESC
             LIMIT 10",
            $params
        );

        $cityBreakdown = array_map(static function (array $r): array {
            $exp = (float) $r['expected_amount'];
            $col = (float) $r['collected_amount'];

            return [
                'city' => (string) $r['city'],
                'count' => (int) $r['count'],
                'expected_amount' => round($exp, 2),
                'collected_amount' => round($col, 2),
                'pending_amount' => round((float) $r['pending_amount'], 2),
                'collection_rate' => $exp > 0 ? round(($col / $exp) * 100, 1) : 0.0,
            ];
        }, $cityRows);

        // Daily COD trend
        $dailyRows = $this->db->fetchAll(
            "SELECT
                DATE(cc.created_at) AS day_date,
                COALESCE(SUM(cc.expected_amount), 0) AS expected_amount,
                COALESCE(SUM(cc.collected_amount), 0) AS collected_amount
             FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id AND s.merchant_id = cc.merchant_id
             WHERE {$whereSql}
             GROUP BY DATE(cc.created_at)
             ORDER BY day_date ASC",
            $params
        );

        $dailyTrend = $this->fillDailyCodSeries($dailyRows, $dateFrom, $dateTo);

        // Paginated rows
        $stmt = $this->db->pdo()->prepare(
            "SELECT
                cc.id,
                cc.shipment_id,
                cc.expected_amount,
                cc.collected_amount,
                cc.status,
                cc.courier_reference,
                cc.collected_at,
                cc.verified_at,
                cc.remarks,
                cc.created_at,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.delivery_city,
                s.total_charges,
                s.currency,
                s.status AS shipment_status
             FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id AND s.merchant_id = cc.merchant_id
             WHERE {$whereSql}
             ORDER BY cc.created_at DESC, cc.id DESC
             LIMIT :limit OFFSET :offset"
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->bindValue(':limit', $perPage, PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, PDO::PARAM_INT);
        $stmt->execute();

        $collections = array_map(static fn(array $r): array => [
            'id' => (int) $r['id'],
            'shipment_id' => (int) $r['shipment_id'],
            'tracking_number' => (string) $r['tracking_number'],
            'order_reference' => $r['order_reference'],
            'receiver_name' => (string) $r['receiver_name'],
            'receiver_phone' => (string) $r['receiver_phone'],
            'delivery_city' => (string) $r['delivery_city'],
            'expected_amount' => round((float) $r['expected_amount'], 2),
            'collected_amount' => round((float) $r['collected_amount'], 2),
            'total_charges' => round((float) $r['total_charges'], 2),
            'currency' => (string) $r['currency'],
            'status' => (string) $r['status'],
            'shipment_status' => (string) $r['shipment_status'],
            'courier_reference' => $r['courier_reference'],
            'collected_at' => $r['collected_at'],
            'verified_at' => $r['verified_at'],
            'remarks' => $r['remarks'],
            'created_at' => (string) $r['created_at'],
        ], $stmt->fetchAll(PDO::FETCH_ASSOC));

        return [
            'summary' => [
                'total_count' => $totalCount,
                'total_expected' => $totalExpected,
                'total_collected' => $totalCollected,
                'pending_amount' => round((float) ($summaryRow['pending_amount'] ?? 0), 2),
                'failed_reversed_amount' => round((float) ($summaryRow['failed_reversed_amount'] ?? 0), 2),
                'collection_rate' => $collectionRate,
                'pending_count' => (int) ($summaryRow['pending_count'] ?? 0),
                'collected_count' => (int) ($summaryRow['collected_count'] ?? 0),
                'partially_collected_count' => (int) ($summaryRow['partially_collected_count'] ?? 0),
                'failed_count' => (int) ($summaryRow['failed_count'] ?? 0),
                'reversed_count' => (int) ($summaryRow['reversed_count'] ?? 0),
                'gross_settled' => round((float) ($settlementRow['gross_settled'] ?? 0), 2),
                'shipping_deductions' => round((float) ($settlementRow['shipping_deductions'] ?? 0), 2),
                'net_settled' => round((float) ($settlementRow['net_settled'] ?? 0), 2),
                'paid_settlements_count' => (int) ($settlementRow['paid_settlements_count'] ?? 0),
                'currency' => !empty($summaryRow['currency']) ? (string) $summaryRow['currency'] : 'PKR',
            ],
            'status_breakdown' => $statusBreakdown,
            'city_breakdown' => $cityBreakdown,
            'daily_trend' => $dailyTrend,
            'cities' => $this->getMerchantCities($merchantId),
            'collections' => $collections,
            'pagination' => $this->buildPagination($totalCount, $page, $perPage),
        ];
    }

    // -------------------------------------------------------------------------
    // 5. Server-Side CSV Export (Full Filtered Dataset)
    // -------------------------------------------------------------------------

    public function buildCsvExport(int $merchantId, string $reportType, array $filters = []): array
    {
        $today = (new DateTimeImmutable('today'))->format('Y-m-d');

        return match ($reportType) {
            'shipments' => $this->exportShipmentsCsv($merchantId, $filters, $today),
            'delivery-performance' => $this->exportDeliveryPerformanceCsv($merchantId, $filters, $today),
            'rto' => $this->exportRtoCsv($merchantId, $filters, $today),
            'cod' => $this->exportCodCsv($merchantId, $filters, $today),
            default => throw new InvalidArgumentException('Unsupported report type for export.'),
        };
    }

    private function exportShipmentsCsv(int $merchantId, array $filters, string $today): array
    {
        [$whereSql, $params] = $this->buildShipmentWhere($merchantId, $filters);

        $stmt = $this->db->pdo()->prepare(
            "SELECT
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.pickup_city,
                s.delivery_city,
                s.payment_type,
                s.cod_amount,
                s.shipping_charges,
                s.fuel_charges,
                s.other_charges,
                s.total_charges,
                s.weight,
                s.quantity,
                s.currency,
                s.status,
                s.created_at
             FROM shipments s
             WHERE {$whereSql}
             ORDER BY s.created_at DESC, s.id DESC
             LIMIT " . self::MAX_EXPORT_ROWS
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->execute();

        $rows = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $rows[] = [
                $r['tracking_number'],
                $r['order_reference'] ?? '',
                $r['receiver_name'],
                $r['receiver_phone'],
                $r['pickup_city'],
                $r['delivery_city'],
                strtoupper((string) $r['payment_type']),
                number_format((float) $r['cod_amount'], 2, '.', ''),
                number_format((float) $r['shipping_charges'], 2, '.', ''),
                number_format((float) $r['fuel_charges'], 2, '.', ''),
                number_format((float) $r['other_charges'], 2, '.', ''),
                number_format((float) $r['total_charges'], 2, '.', ''),
                number_format((float) $r['weight'], 2, '.', ''),
                (int) $r['quantity'],
                $r['currency'],
                $r['status'],
                $r['created_at'],
            ];
        }

        return [
            'filename' => "shipment-report-{$today}.csv",
            'headers' => [
                'Tracking Number',
                'Order Reference',
                'Receiver Name',
                'Receiver Phone',
                'Pickup City',
                'Delivery City',
                'Payment Type',
                'COD Amount',
                'Shipping Charges',
                'Fuel Charges',
                'Other Charges',
                'Total Charges',
                'Weight (kg)',
                'Pieces',
                'Currency',
                'Status',
                'Created At',
            ],
            'rows' => $rows,
        ];
    }

    private function exportDeliveryPerformanceCsv(int $merchantId, array $filters, string $today): array
    {
        $report = $this->getDeliveryPerformanceReport($merchantId, $filters);

        $rows = [];
        foreach ($report['city_performance'] as $c) {
            $rows[] = [
                $c['city'],
                $c['total'],
                $c['delivered'],
                $c['delivery_failed'],
                $c['returned'],
                $c['in_progress'],
                $c['cancelled'],
                $c['evaluated'],
                $c['success_rate'] . '%',
                $c['rto_rate'] . '%',
                number_format((float) $c['total_cod'], 2, '.', ''),
                $c['avg_delivery_hours'] !== null ? $c['avg_delivery_hours'] : 'N/A',
            ];
        }

        return [
            'filename' => "delivery-performance-report-{$today}.csv",
            'headers' => [
                'City',
                'Total Shipments',
                'Delivered',
                'Delivery Failed',
                'Returned (RTO)',
                'In Progress',
                'Cancelled',
                'Evaluated Attempts',
                'Success Rate',
                'RTO / Failure Rate',
                'Total COD',
                'Avg Delivery Time (hrs)',
            ],
            'rows' => $rows,
        ];
    }

    private function exportRtoCsv(int $merchantId, array $filters, string $today): array
    {
        [$whereSql, $params] = $this->buildRtoWhere($merchantId, $filters);

        $stmt = $this->db->pdo()->prepare(
            "SELECT
                sr.return_reference,
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.delivery_city,
                sr.return_type,
                sr.reason,
                sr.status,
                s.status AS shipment_status,
                s.payment_type,
                s.cod_amount,
                s.total_charges,
                s.currency,
                sr.requested_at,
                sr.completed_at
             FROM shipment_returns sr
             INNER JOIN shipments s ON s.id = sr.shipment_id AND s.merchant_id = sr.merchant_id
             WHERE {$whereSql}
             ORDER BY sr.requested_at DESC, sr.id DESC
             LIMIT " . self::MAX_EXPORT_ROWS
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->execute();

        $rows = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $rows[] = [
                $r['return_reference'],
                $r['tracking_number'],
                $r['order_reference'] ?? '',
                $r['receiver_name'],
                $r['receiver_phone'],
                $r['delivery_city'],
                $r['return_type'],
                $r['reason'],
                $r['status'],
                $r['shipment_status'],
                strtoupper((string) $r['payment_type']),
                number_format((float) $r['cod_amount'], 2, '.', ''),
                number_format((float) $r['total_charges'], 2, '.', ''),
                $r['currency'],
                $r['requested_at'],
                $r['completed_at'] ?? '',
            ];
        }

        return [
            'filename' => "rto-returns-report-{$today}.csv",
            'headers' => [
                'Return Reference',
                'Tracking Number',
                'Order Reference',
                'Receiver Name',
                'Receiver Phone',
                'Delivery City',
                'Return Type',
                'Reason',
                'Return Status',
                'Shipment Status',
                'Payment Type',
                'COD Amount',
                'Shipping Charges',
                'Currency',
                'Requested At',
                'Completed At',
            ],
            'rows' => $rows,
        ];
    }

    private function exportCodCsv(int $merchantId, array $filters, string $today): array
    {
        [$whereSql, $params] = $this->buildCodWhere($merchantId, $filters);

        $stmt = $this->db->pdo()->prepare(
            "SELECT
                s.tracking_number,
                s.order_reference,
                s.receiver_name,
                s.receiver_phone,
                s.delivery_city,
                cc.expected_amount,
                cc.collected_amount,
                s.total_charges,
                s.currency,
                cc.status,
                s.status AS shipment_status,
                cc.courier_reference,
                cc.collected_at,
                cc.verified_at,
                cc.remarks
             FROM cod_collections cc
             INNER JOIN shipments s ON s.id = cc.shipment_id AND s.merchant_id = cc.merchant_id
             WHERE {$whereSql}
             ORDER BY cc.created_at DESC, cc.id DESC
             LIMIT " . self::MAX_EXPORT_ROWS
        );
        foreach ($params as $key => $val) {
            $stmt->bindValue(':' . $key, $val);
        }
        $stmt->execute();

        $rows = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $rows[] = [
                $r['tracking_number'],
                $r['order_reference'] ?? '',
                $r['receiver_name'],
                $r['receiver_phone'],
                $r['delivery_city'],
                number_format((float) $r['expected_amount'], 2, '.', ''),
                number_format((float) $r['collected_amount'], 2, '.', ''),
                number_format((float) $r['total_charges'], 2, '.', ''),
                $r['currency'],
                $r['status'],
                $r['shipment_status'],
                $r['courier_reference'] ?? '',
                $r['collected_at'] ?? '',
                $r['verified_at'] ?? '',
                $r['remarks'] ?? '',
            ];
        }

        return [
            'filename' => "cod-report-{$today}.csv",
            'headers' => [
                'Tracking Number',
                'Order Reference',
                'Receiver Name',
                'Receiver Phone',
                'Delivery City',
                'Expected COD',
                'Collected COD',
                'Shipping Charges',
                'Currency',
                'COD Status',
                'Shipment Status',
                'Courier Reference',
                'Collected At',
                'Verified At',
                'Remarks',
            ],
            'rows' => $rows,
        ];
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    private function buildShipmentWhere(int $merchantId, array $filters): array
    {
        $clauses = ['s.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        $dateFrom = $this->sanitizeDate($filters['date_from'] ?? null);
        if ($dateFrom !== null) {
            $clauses[] = 'DATE(s.created_at) >= :date_from';
            $params['date_from'] = $dateFrom;
        }

        $dateTo = $this->sanitizeDate($filters['date_to'] ?? null);
        if ($dateTo !== null) {
            $clauses[] = 'DATE(s.created_at) <= :date_to';
            $params['date_to'] = $dateTo;
        }

        $status = trim((string) ($filters['status'] ?? ''));
        if ($status !== '' && in_array($status, self::ALLOWED_SHIPMENT_STATUSES, true)) {
            $clauses[] = 's.status = :status';
            $params['status'] = $status;
        }

        $paymentType = trim((string) ($filters['payment_type'] ?? ''));
        if ($paymentType !== '' && in_array($paymentType, self::ALLOWED_PAYMENT_TYPES, true)) {
            $clauses[] = 's.payment_type = :payment_type';
            $params['payment_type'] = $paymentType;
        }

        $city = trim((string) ($filters['city'] ?? ''));
        if ($city !== '') {
            $clauses[] = 's.delivery_city = :city';
            $params['city'] = $city;
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $clauses[] = '(s.tracking_number LIKE :search_t OR s.order_reference LIKE :search_o OR s.receiver_name LIKE :search_r OR s.receiver_phone LIKE :search_p OR s.delivery_city LIKE :search_c)';
            $like = '%' . $search . '%';
            $params['search_t'] = $like;
            $params['search_o'] = $like;
            $params['search_r'] = $like;
            $params['search_p'] = $like;
            $params['search_c'] = $like;
        }

        return [implode(' AND ', $clauses), $params];
    }

    private function buildRtoWhere(int $merchantId, array $filters): array
    {
        $clauses = ['sr.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        $dateFrom = $this->sanitizeDate($filters['date_from'] ?? null);
        if ($dateFrom !== null) {
            $clauses[] = 'DATE(sr.requested_at) >= :date_from';
            $params['date_from'] = $dateFrom;
        }

        $dateTo = $this->sanitizeDate($filters['date_to'] ?? null);
        if ($dateTo !== null) {
            $clauses[] = 'DATE(sr.requested_at) <= :date_to';
            $params['date_to'] = $dateTo;
        }

        $status = trim((string) ($filters['status'] ?? ''));
        if ($status !== '' && in_array($status, self::ALLOWED_RETURN_STATUSES, true)) {
            $clauses[] = 'sr.status = :status';
            $params['status'] = $status;
        }

        $returnType = trim((string) ($filters['return_type'] ?? ''));
        if ($returnType !== '' && in_array($returnType, self::ALLOWED_RETURN_TYPES, true)) {
            $clauses[] = 'sr.return_type = :return_type';
            $params['return_type'] = $returnType;
        }

        $city = trim((string) ($filters['city'] ?? ''));
        if ($city !== '') {
            $clauses[] = 's.delivery_city = :city';
            $params['city'] = $city;
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $clauses[] = '(sr.return_reference LIKE :search_ref OR s.tracking_number LIKE :search_t OR s.order_reference LIKE :search_o OR s.receiver_name LIKE :search_r OR sr.reason LIKE :search_rs)';
            $like = '%' . $search . '%';
            $params['search_ref'] = $like;
            $params['search_t'] = $like;
            $params['search_o'] = $like;
            $params['search_r'] = $like;
            $params['search_rs'] = $like;
        }

        return [implode(' AND ', $clauses), $params];
    }

    private function buildCodWhere(int $merchantId, array $filters): array
    {
        $clauses = ['cc.merchant_id = :merchant_id'];
        $params = ['merchant_id' => $merchantId];

        $dateFrom = $this->sanitizeDate($filters['date_from'] ?? null);
        if ($dateFrom !== null) {
            $clauses[] = 'DATE(cc.created_at) >= :date_from';
            $params['date_from'] = $dateFrom;
        }

        $dateTo = $this->sanitizeDate($filters['date_to'] ?? null);
        if ($dateTo !== null) {
            $clauses[] = 'DATE(cc.created_at) <= :date_to';
            $params['date_to'] = $dateTo;
        }

        $status = trim((string) ($filters['status'] ?? ''));
        if ($status !== '' && in_array($status, self::ALLOWED_COD_STATUSES, true)) {
            $clauses[] = 'cc.status = :status';
            $params['status'] = $status;
        }

        $city = trim((string) ($filters['city'] ?? ''));
        if ($city !== '') {
            $clauses[] = 's.delivery_city = :city';
            $params['city'] = $city;
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $clauses[] = '(s.tracking_number LIKE :search_t OR s.order_reference LIKE :search_o OR s.receiver_name LIKE :search_r OR cc.courier_reference LIKE :search_cr OR s.delivery_city LIKE :search_c)';
            $like = '%' . $search . '%';
            $params['search_t'] = $like;
            $params['search_o'] = $like;
            $params['search_r'] = $like;
            $params['search_cr'] = $like;
            $params['search_c'] = $like;
        }

        return [implode(' AND ', $clauses), $params];
    }

    private function getMerchantCities(int $merchantId): array
    {
        $rows = $this->db->fetchAll(
            "SELECT DISTINCT delivery_city
             FROM shipments
             WHERE merchant_id = :merchant_id
               AND delivery_city IS NOT NULL
               AND delivery_city != ''
             ORDER BY delivery_city ASC",
            ['merchant_id' => $merchantId]
        );

        return array_map(static fn(array $r): string => (string) $r['delivery_city'], $rows);
    }

    private function fillDailyPerformanceSeries(array $rows, ?string $dateFrom, ?string $dateTo): array
    {
        $byDate = [];
        foreach ($rows as $row) {
            $total = (int) $row['total'];
            $delivered = (int) $row['delivered'];
            $failed = (int) $row['failed'];
            $returned = (int) $row['returned'];
            $eval = $delivered + $failed + $returned;
            $byDate[(string) $row['day_date']] = [
                'total' => $total,
                'delivered' => $delivered,
                'failed' => $failed,
                'returned' => $returned,
                'success_rate' => $eval > 0 ? round(($delivered / $eval) * 100, 1) : 0.0,
            ];
        }

        if ($dateFrom !== null && $dateTo !== null) {
            $start = DateTimeImmutable::createFromFormat('Y-m-d', $dateFrom);
            $end = DateTimeImmutable::createFromFormat('Y-m-d', $dateTo);
        } elseif (!empty($rows)) {
            $start = DateTimeImmutable::createFromFormat('Y-m-d', (string) $rows[0]['day_date']);
            $end = DateTimeImmutable::createFromFormat('Y-m-d', (string) $rows[count($rows) - 1]['day_date']);
        } else {
            $end = new DateTimeImmutable('today');
            $start = $end->sub(new DateInterval('P29D'));
        }

        if (!$start || !$end || $start > $end) {
            return [];
        }

        $diffDays = (int) $start->diff($end)->days;
        if ($diffDays > 120) {
            // Avoid massive zero-filled series for very large custom ranges
            $series = [];
            foreach ($byDate as $isoDate => $entry) {
                $dt = DateTimeImmutable::createFromFormat('Y-m-d', $isoDate);
                $series[] = [
                    'date' => $isoDate,
                    'label' => $dt ? $dt->format('M j') : $isoDate,
                    ...$entry,
                ];
            }
            return $series;
        }

        $series = [];
        $period = new DatePeriod($start, new DateInterval('P1D'), $end->add(new DateInterval('P1D')));
        foreach ($period as $date) {
            $iso = $date->format('Y-m-d');
            $entry = $byDate[$iso] ?? [
                'total' => 0,
                'delivered' => 0,
                'failed' => 0,
                'returned' => 0,
                'success_rate' => 0.0,
            ];
            $series[] = [
                'date' => $iso,
                'label' => $date->format('M j'),
                ...$entry,
            ];
        }

        return $series;
    }

    private function fillDailyCodSeries(array $rows, ?string $dateFrom, ?string $dateTo): array
    {
        $byDate = [];
        foreach ($rows as $row) {
            $byDate[(string) $row['day_date']] = [
                'expected_amount' => round((float) $row['expected_amount'], 2),
                'collected_amount' => round((float) $row['collected_amount'], 2),
            ];
        }

        if ($dateFrom !== null && $dateTo !== null) {
            $start = DateTimeImmutable::createFromFormat('Y-m-d', $dateFrom);
            $end = DateTimeImmutable::createFromFormat('Y-m-d', $dateTo);
        } elseif (!empty($rows)) {
            $start = DateTimeImmutable::createFromFormat('Y-m-d', (string) $rows[0]['day_date']);
            $end = DateTimeImmutable::createFromFormat('Y-m-d', (string) $rows[count($rows) - 1]['day_date']);
        } else {
            $end = new DateTimeImmutable('today');
            $start = $end->sub(new DateInterval('P29D'));
        }

        if (!$start || !$end || $start > $end) {
            return [];
        }

        $diffDays = (int) $start->diff($end)->days;
        if ($diffDays > 120) {
            $series = [];
            foreach ($byDate as $isoDate => $entry) {
                $dt = DateTimeImmutable::createFromFormat('Y-m-d', $isoDate);
                $series[] = [
                    'date' => $isoDate,
                    'label' => $dt ? $dt->format('M j') : $isoDate,
                    ...$entry,
                ];
            }
            return $series;
        }

        $series = [];
        $period = new DatePeriod($start, new DateInterval('P1D'), $end->add(new DateInterval('P1D')));
        foreach ($period as $date) {
            $iso = $date->format('Y-m-d');
            $entry = $byDate[$iso] ?? [
                'expected_amount' => 0.0,
                'collected_amount' => 0.0,
            ];
            $series[] = [
                'date' => $iso,
                'label' => $date->format('M j'),
                ...$entry,
            ];
        }

        return $series;
    }

    private function sanitizeDate(mixed $value): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        $trimmed = trim($value);
        if ($trimmed === '') {
            return null;
        }
        $dt = DateTimeImmutable::createFromFormat('Y-m-d', $trimmed);
        if ($dt === false || $dt->format('Y-m-d') !== $trimmed) {
            return null;
        }
        return $trimmed;
    }

    private function buildPagination(int $total, int $page, int $perPage): array
    {
        $totalPages = max(1, (int) ceil($total / $perPage));
        return [
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'total_pages' => $totalPages,
        ];
    }
}
