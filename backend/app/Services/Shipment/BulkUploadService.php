<?php

declare(strict_types=1);

namespace Service\Shipment;

use Database;
use DomainException;
use PDO;
use Throwable;
use Validators\Shipment\ShipmentValidator;

class BulkUploadService
{
    public const TEMPLATE_COLUMNS = [
        'order_reference',
        'sender_name',
        'sender_phone',
        'pickup_address',
        'pickup_city',
        'receiver_name',
        'receiver_phone',
        'receiver_alternate_phone',
        'delivery_address',
        'delivery_city',
        'delivery_instructions',
        'parcel_description',
        'quantity',
        'weight',
        'length',
        'width',
        'height',
        'declared_value',
        'payment_type',
        'cod_amount',
        'status',
    ];

    public function __construct(
        private Database $db,
        private ShipmentService $shipmentService
    ) {}

    public function list(int $merchantId): array
    {
        $stmt = $this->db->pdo()->prepare(
            'SELECT * FROM bulk_uploads WHERE merchant_id = :merchant_id ORDER BY created_at DESC, id DESC'
        );
        $stmt->execute(['merchant_id' => $merchantId]);

        return array_map([$this, 'formatUpload'], $stmt->fetchAll(PDO::FETCH_ASSOC));
    }

    public function getById(int $merchantId, int $uploadId): ?array
    {
        $upload = $this->db->fetchOne(
            'SELECT * FROM bulk_uploads WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$uploadId, $merchantId]
        );

        if ($upload === null) {
            return null;
        }

        $rows = $this->db->fetchAll(
            'SELECT bur.*, s.tracking_number
             FROM bulk_upload_rows bur
             LEFT JOIN shipments s ON s.id = bur.shipment_id AND s.merchant_id = ?
             WHERE bur.bulk_upload_id = ?
             ORDER BY bur.row_number ASC',
            [$merchantId, $uploadId]
        );

        $formattedRows = array_map(static function (array $row): array {
            $decoded = json_decode((string) $row['row_data'], true);
            return [
                'id' => (int) $row['id'],
                'bulk_upload_id' => (int) $row['bulk_upload_id'],
                'row_number' => (int) $row['row_number'],
                'row_data' => is_array($decoded) ? $decoded : [],
                'status' => $row['status'],
                'error_message' => $row['error_message'],
                'shipment_id' => $row['shipment_id'] !== null ? (int) $row['shipment_id'] : null,
                'tracking_number' => $row['tracking_number'] ?? null,
                'created_at' => $row['created_at'],
            ];
        }, $rows);

        return [
            'upload' => $this->formatUpload($upload),
            'rows' => $formattedRows,
        ];
    }

    /**
     * Store uploaded CSV in storage/public/shipment_bulk, parse and validate all rows.
     *
     * @throws Throwable
     */
    public function uploadAndValidate(int $merchantId, int $userId, array $uploadedFile, array $merchantDefaults = []): array
    {
        if (($uploadedFile['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new DomainException('File upload failed. Please select a valid CSV file.', 422);
        }

        $originalName = basename((string) ($uploadedFile['name'] ?? 'upload.csv'));
        $ext = strtolower(pathinfo($originalName, PATHINFO_EXTENSION));
        if ($ext !== 'csv') {
            throw new DomainException('Only CSV (.csv) files are supported for bulk upload.', 422);
        }

        $size = (int) ($uploadedFile['size'] ?? 0);
        if ($size <= 0 || $size > 5 * 1024 * 1024) {
            throw new DomainException('CSV file must be between 1 byte and 5 MB.', 422);
        }

        $targetDir = STORAGE_PATH . DIRECTORY_SEPARATOR . 'public' . DIRECTORY_SEPARATOR . 'shipment_bulk';
        if (!is_dir($targetDir) && !mkdir($targetDir, 0755, true) && !is_dir($targetDir)) {
            throw new DomainException('Unable to create bulk upload storage directory.', 500);
        }

        $safeBase = preg_replace('/[^a-zA-Z0-9_-]/', '_', pathinfo($originalName, PATHINFO_FILENAME)) ?: 'bulk';
        $storedFileName = sprintf('merchant_%d_%s_%s.csv', $merchantId, date('YmdHis'), substr($safeBase, 0, 40));
        $absolutePath = $targetDir . DIRECTORY_SEPARATOR . $storedFileName;
        $relativePath = 'storage/public/shipment_bulk/' . $storedFileName;

        $tmpPath = (string) ($uploadedFile['tmp_name'] ?? '');
        $moved = is_uploaded_file($tmpPath)
            ? move_uploaded_file($tmpPath, $absolutePath)
            : @rename($tmpPath, $absolutePath);

        if (!$moved) {
            throw new DomainException('Failed to store uploaded file in storage/public/shipment_bulk.', 500);
        }

        $parsedRows = $this->parseCsv($absolutePath);
        if (empty($parsedRows)) {
            throw new DomainException('The uploaded CSV file contains no data rows.', 422);
        }

        return $this->db->transaction(function (Database $db) use ($merchantId, $userId, $originalName, $relativePath, $parsedRows, $merchantDefaults) {
            $validCount = 0;
            $invalidCount = 0;
            $preparedRows = [];

            foreach ($parsedRows as $index => $rawRow) {
                $rowNumber = $index + 1;

                // Apply merchant defaults when sender/pickup fields are left blank in CSV
                $normalized = $this->normalizeRow($rawRow, $merchantDefaults);
                $errors = ShipmentValidator::validateCreate($normalized);

                if ($errors === null) {
                    $validCount++;
                    $status = 'valid';
                    $errorMessage = null;
                } else {
                    $invalidCount++;
                    $status = 'invalid';
                    $flatErrors = [];
                    foreach ($errors as $messages) {
                        foreach ($messages as $msg) {
                            $flatErrors[] = $msg;
                        }
                    }
                    $errorMessage = implode(' | ', $flatErrors);
                }

                $preparedRows[] = [
                    'row_number' => $rowNumber,
                    'row_data' => json_encode($normalized, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    'status' => $status,
                    'error_message' => $errorMessage,
                ];
            }

            $uploadStatus = $validCount > 0 ? 'validated' : 'failed';

            $uploadId = (int) $db->insert(
                'INSERT INTO bulk_uploads (
                    merchant_id, uploaded_by_user_id, file_name, file_path,
                    total_rows, successful_rows, failed_rows, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $merchantId,
                    $userId,
                    $originalName,
                    $relativePath,
                    count($preparedRows),
                    $validCount,
                    $invalidCount,
                    $uploadStatus,
                ]
            );

            foreach ($preparedRows as $row) {
                $db->insert(
                    'INSERT INTO bulk_upload_rows (
                        bulk_upload_id, row_number, row_data, status, error_message
                    ) VALUES (?, ?, ?, ?, ?)',
                    [
                        $uploadId,
                        $row['row_number'],
                        $row['row_data'],
                        $row['status'],
                        $row['error_message'],
                    ]
                );
            }

            return $this->getById($merchantId, $uploadId);
        });
    }

    /**
     * Process all valid rows in a bulk upload batch into actual shipments.
     *
     * @throws Throwable
     */
    public function processBatch(int $merchantId, int $userId, int $uploadId): array
    {
        $upload = $this->db->fetchOne(
            'SELECT * FROM bulk_uploads WHERE id = ? AND merchant_id = ? LIMIT 1',
            [$uploadId, $merchantId]
        );

        if ($upload === null) {
            throw new DomainException('Bulk upload batch not found.', 404);
        }

        if ($upload['status'] === 'completed') {
            throw new DomainException('This bulk upload batch has already been processed.', 422);
        }

        $validRows = $this->db->fetchAll(
            "SELECT * FROM bulk_upload_rows WHERE bulk_upload_id = ? AND status = 'valid' ORDER BY row_number ASC",
            [$uploadId]
        );

        if (empty($validRows)) {
            throw new DomainException('No valid rows available to process in this batch.', 422);
        }

        $this->db->execute(
            "UPDATE bulk_uploads SET status = 'processing' WHERE id = ? AND merchant_id = ?",
            [$uploadId, $merchantId]
        );

        $processedCount = 0;
        $failedCount = (int) $this->db->fetchOne(
            "SELECT COUNT(*) AS cnt FROM bulk_upload_rows WHERE bulk_upload_id = ? AND status = 'invalid'",
            [$uploadId]
        )['cnt'];

        foreach ($validRows as $row) {
            $rowData = json_decode((string) $row['row_data'], true);
            if (!is_array($rowData)) {
                $this->db->execute(
                    "UPDATE bulk_upload_rows SET status = 'failed', error_message = ? WHERE id = ?",
                    ['Corrupted row data.', (int) $row['id']]
                );
                $failedCount++;
                continue;
            }

            try {
                if (empty($rowData['status'])) {
                    $rowData['status'] = 'booked';
                }
                $shipment = $this->shipmentService->create($merchantId, $userId, $rowData);

                $this->db->execute(
                    "UPDATE bulk_upload_rows SET status = 'processed', shipment_id = ?, error_message = NULL WHERE id = ?",
                    [$shipment['id'], (int) $row['id']]
                );
                $processedCount++;
            } catch (Throwable $e) {
                $this->db->execute(
                    "UPDATE bulk_upload_rows SET status = 'failed', error_message = ? WHERE id = ?",
                    [$e->getMessage(), (int) $row['id']]
                );
                $failedCount++;
            }
        }

        $finalStatus = $processedCount > 0 ? 'completed' : 'failed';
        $this->db->execute(
            'UPDATE bulk_uploads SET successful_rows = ?, failed_rows = ?, status = ? WHERE id = ? AND merchant_id = ?',
            [$processedCount, $failedCount, $finalStatus, $uploadId, $merchantId]
        );

        return $this->getById($merchantId, $uploadId);
    }

    private function parseCsv(string $filePath): array
    {
        $handle = fopen($filePath, 'rb');
        if ($handle === false) {
            throw new DomainException('Unable to read uploaded CSV file.', 500);
        }

        try {
            $headers = fgetcsv($handle, 0, ',', '"', '\\');
            if ($headers === false || empty($headers)) {
                return [];
            }

            // Strip UTF-8 BOM if present on first header
            $headers[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string) $headers[0]);
            $normalizedHeaders = array_map(
                static fn($h) => strtolower(trim(str_replace([' ', '-'], '_', (string) $h))),
                $headers
            );

            $rows = [];
            while (($line = fgetcsv($handle, 0, ',', '"', '\\')) !== false) {
                // Skip completely blank lines
                if (count($line) === 1 && trim((string) ($line[0] ?? '')) === '') {
                    continue;
                }

                $assoc = [];
                foreach ($normalizedHeaders as $idx => $col) {
                    if ($col === '') {
                        continue;
                    }
                    $assoc[$col] = isset($line[$idx]) ? trim((string) $line[$idx]) : '';
                }
                $rows[] = $assoc;
            }

            return $rows;
        } finally {
            fclose($handle);
        }
    }

    private function normalizeRow(array $row, array $merchantDefaults): array
    {
        $paymentType = strtolower(trim((string) ($row['payment_type'] ?? 'cod')));
        if ($paymentType === '') {
            $paymentType = 'cod';
        }

        return [
            'order_reference' => $row['order_reference'] ?? '',
            'sender_name' => !empty($row['sender_name']) ? $row['sender_name'] : ($merchantDefaults['sender_name'] ?? ''),
            'sender_phone' => !empty($row['sender_phone']) ? $row['sender_phone'] : ($merchantDefaults['sender_phone'] ?? ''),
            'pickup_address' => !empty($row['pickup_address']) ? $row['pickup_address'] : ($merchantDefaults['pickup_address'] ?? ''),
            'pickup_city' => !empty($row['pickup_city']) ? $row['pickup_city'] : ($merchantDefaults['pickup_city'] ?? ''),
            'receiver_name' => $row['receiver_name'] ?? '',
            'receiver_phone' => $row['receiver_phone'] ?? '',
            'receiver_alternate_phone' => $row['receiver_alternate_phone'] ?? '',
            'delivery_address' => $row['delivery_address'] ?? '',
            'delivery_city' => $row['delivery_city'] ?? '',
            'delivery_instructions' => $row['delivery_instructions'] ?? '',
            'parcel_description' => $row['parcel_description'] ?? '',
            'quantity' => ($row['quantity'] ?? '') !== '' ? $row['quantity'] : 1,
            'weight' => $row['weight'] ?? '',
            'length' => $row['length'] ?? null,
            'width' => $row['width'] ?? null,
            'height' => $row['height'] ?? null,
            'declared_value' => $row['declared_value'] ?? null,
            'payment_type' => $paymentType,
            'cod_amount' => ($row['cod_amount'] ?? '') !== '' ? $row['cod_amount'] : 0,
            'status' => in_array($row['status'] ?? '', ['pending', 'booked'], true) ? $row['status'] : 'booked',
        ];
    }

    private function formatUpload(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'merchant_id' => (int) $row['merchant_id'],
            'uploaded_by_user_id' => (int) $row['uploaded_by_user_id'],
            'file_name' => $row['file_name'],
            'file_path' => $row['file_path'],
            'total_rows' => (int) $row['total_rows'],
            'successful_rows' => (int) $row['successful_rows'],
            'failed_rows' => (int) $row['failed_rows'],
            'status' => $row['status'],
            'created_at' => $row['created_at'],
            'updated_at' => $row['updated_at'],
        ];
    }
}
