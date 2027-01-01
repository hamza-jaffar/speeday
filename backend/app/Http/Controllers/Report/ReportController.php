<?php

declare(strict_types=1);

namespace Http\Controllers\Report;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use InvalidArgumentException;
use Service\Audit\AuditLogService;
use Service\Report\ReportService;

class ReportController
{
    private ReportService $reportService;
    private AuditLogService $auditService;

    public function __construct(Database $db)
    {
        $this->reportService = new ReportService($db);
        $this->auditService = new AuditLogService($db);
    }

    public function shipments(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 20),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'status' => Request::query('status'),
            'payment_type' => Request::query('payment_type'),
            'city' => Request::query('city'),
            'search' => Request::query('search'),
        ];

        $data = $this->reportService->getShipmentReport((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'Shipment report retrieved successfully.'
        );
    }

    public function deliveryPerformance(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'city' => Request::query('city'),
            'payment_type' => Request::query('payment_type'),
        ];

        $data = $this->reportService->getDeliveryPerformanceReport((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'Delivery performance report retrieved successfully.'
        );
    }

    public function rto(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 20),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'status' => Request::query('status'),
            'return_type' => Request::query('return_type'),
            'city' => Request::query('city'),
            'search' => Request::query('search'),
        ];

        $data = $this->reportService->getRtoReport((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'RTO report retrieved successfully.'
        );
    }

    public function cod(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $filters = [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 20),
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'status' => Request::query('status'),
            'city' => Request::query('city'),
            'search' => Request::query('search'),
        ];

        $data = $this->reportService->getCodReport((int) $merchant['id'], $filters);

        Response::success(
            data: $data,
            message: 'COD report retrieved successfully.'
        );
    }

    public function exportCsv(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $type = trim((string) Request::query('type', ''));
        $filters = [
            'date_from' => Request::query('date_from'),
            'date_to' => Request::query('date_to'),
            'status' => Request::query('status'),
            'payment_type' => Request::query('payment_type'),
            'return_type' => Request::query('return_type'),
            'city' => Request::query('city'),
            'search' => Request::query('search'),
        ];

        try {
            $export = $this->reportService->buildCsvExport((int) $merchant['id'], $type, $filters);
        } catch (InvalidArgumentException $e) {
            Response::error($e->getMessage(), 422);
        }

        $this->auditService->log(
            action: 'report_exported',
            module: 'reports',
            description: "Exported {$type} report CSV (" . count($export['rows']) . ' rows)',
            entityType: 'report',
            newValues: [
                'type' => $type,
                'row_count' => count($export['rows']),
                'filters' => array_filter($filters, static fn($v) => $v !== null && $v !== ''),
            ]
        );

        http_response_code(200);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $export['filename'] . '"');
        header('Cache-Control: no-store, private');
        header('X-Content-Type-Options: nosniff');

        $out = fopen('php://output', 'w');
        if ($out !== false) {
            // UTF-8 BOM so Microsoft Excel detects UTF-8 properly
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, $export['headers'], ',', '"', '');
            foreach ($export['rows'] as $row) {
                fputcsv($out, $row, ',', '"', '');
            }
            fclose($out);
        }

        exit;
    }
}
