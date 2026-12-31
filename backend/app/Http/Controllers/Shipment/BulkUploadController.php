<?php

declare(strict_types=1);

namespace Http\Controllers\Shipment;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Profile\ProfileService;
use Service\Shipment\BulkUploadService;
use Service\Shipment\ShipmentService;
use Throwable;

class BulkUploadController
{
    private BulkUploadService $bulkService;
    private ProfileService $profileService;

    public function __construct(Database $db)
    {
        $this->bulkService = new BulkUploadService($db, new ShipmentService($db));
        $this->profileService = new ProfileService($db);
    }

    public function index(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $uploads = $this->bulkService->list((int) $merchant['id']);

        Response::success(
            data: ['uploads' => $uploads],
            message: 'Bulk uploads retrieved successfully.'
        );
    }

    public function show(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = (int) Request::query('id', 0);
        if ($id <= 0) {
            Response::error('Valid bulk upload ID is required.', 422);
        }

        $detail = $this->bulkService->getById((int) $merchant['id'], $id);
        if ($detail === null) {
            Response::notFound('Bulk upload batch not found.');
        }

        Response::success(
            data: $detail,
            message: 'Bulk upload details retrieved successfully.'
        );
    }

    public function template(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $columns = BulkUploadService::TEMPLATE_COLUMNS;

        $sample = [
            'ORD-1001',
            $merchant['business_name'] ?? 'My Store',
            '03001234567',
            'Plot 12, Industrial Area',
            'Lahore',
            'Ali Khan',
            '03219876543',
            '',
            'House 45, Block B, Gulshan',
            'Karachi',
            'Call before delivery',
            'Electronic Accessories',
            '1',
            '1.5',
            '20',
            '15',
            '10',
            '3500',
            'cod',
            '3500',
            'booked',
        ];

        http_response_code(200);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="speeday_shipment_bulk_template.csv"');
        header('Cache-Control: no-store, private');

        $out = fopen('php://output', 'wb');
        fputcsv($out, $columns, ',', '"', '\\');
        fputcsv($out, $sample, ',', '"', '\\');
        fclose($out);
        exit;
    }

    /**
     * @throws Throwable
     */
    public function upload(): never
    {
        $user = RequestContext::user();
        $merchant = RequestContext::merchant();

        if ($user === null || $merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        if (empty($_FILES['file'])) {
            Response::error('Please attach a CSV file to upload.', 422);
        }

        $profile = $this->profileService->getProfile((int) $user['id'], (int) $merchant['id']);
        $merchantInfo = $profile['merchant'] ?? [];

        $defaults = [
            'sender_name' => $merchantInfo['business_name'] ?? ($merchant['business_name'] ?? ''),
            'sender_phone' => $merchantInfo['business_phone'] ?? '',
            'pickup_address' => $merchantInfo['business_address'] ?? '',
            'pickup_city' => $merchantInfo['city'] ?? '',
        ];

        try {
            $result = $this->bulkService->uploadAndValidate(
                (int) $merchant['id'],
                (int) $user['id'],
                $_FILES['file'],
                $defaults
            );

            Response::success(
                data: $result,
                message: 'Bulk file uploaded and validated successfully.',
                statusCode: 201
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function process(): never
    {
        $user = RequestContext::user();
        $merchant = RequestContext::merchant();

        if ($user === null || $merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = Request::json();
        $id = (int) ($data['id'] ?? Request::query('id', 0));
        if ($id <= 0) {
            Response::error('Valid bulk upload ID is required.', 422);
        }

        try {
            $result = $this->bulkService->processBatch(
                (int) $merchant['id'],
                (int) $user['id'],
                $id
            );

            Response::success(
                data: $result,
                message: 'Bulk upload batch processed successfully.'
            );
        } catch (DomainException $exception) {
            Response::error(
                message: $exception->getMessage(),
                statusCode: $exception->getCode() ?: 422
            );
        }
    }
}
