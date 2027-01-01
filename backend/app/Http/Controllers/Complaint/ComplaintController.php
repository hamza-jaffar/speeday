<?php

declare(strict_types=1);

namespace Http\Controllers\Complaint;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use DomainException;
use JsonException;
use Service\Complaint\ComplaintService;
use Throwable;

class ComplaintController
{
    private ComplaintService $complaintService;

    public function __construct(Database $db)
    {
        $this->complaintService = new ComplaintService($db);
    }

    public function index(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $data = $this->complaintService->list((int) $merchant['id'], [
            'page' => Request::query('page', 1),
            'per_page' => Request::query('per_page', 15),
            'status' => Request::query('status'),
            'category' => Request::query('category'),
            'search' => Request::query('search'),
        ]);

        Response::success(
            data: $data,
            message: 'Complaints retrieved successfully.'
        );
    }

    public function show(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $ref = trim((string) (Request::query('number') ?? Request::query('id') ?? ''));
        if ($ref === '') {
            Response::error('Valid ticket number or ID is required.', 422);
        }

        $detail = $this->complaintService->getDetail((int) $merchant['id'], $ref, true);
        if ($detail === null) {
            Response::notFound('Complaint ticket not found.');
        }

        Response::success(
            data: $detail,
            message: 'Complaint ticket retrieved successfully.'
        );
    }

    /**
     * Supports both JSON and multipart/form-data (for attachments).
     *
     * @throws Throwable
     */
    public function store(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $isMultipart = str_contains(Request::contentType(), 'multipart/form-data');
        $payload = $isMultipart ? $_POST : Request::json();
        $files = $this->normalizeUploadedFiles('attachments');

        try {
            $detail = $this->complaintService->create(
                (int) $merchant['id'],
                (int) $user['id'],
                (string) $user['name'],
                $payload,
                $files
            );

            Response::success(
                data: $detail,
                message: 'Complaint submitted successfully.',
                statusCode: 201
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    /**
     * @throws JsonException
     * @throws Throwable
     */
    public function reply(): never
    {
        $merchant = RequestContext::merchant();
        $user = RequestContext::user();
        if ($merchant === null || $user === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $isMultipart = str_contains(Request::contentType(), 'multipart/form-data');
        $payload = $isMultipart ? $_POST : Request::json();
        $ticketId = (int) ($payload['ticket_id'] ?? $payload['id'] ?? 0);
        $message = (string) ($payload['message'] ?? '');
        $files = $this->normalizeUploadedFiles('attachments');

        if ($ticketId <= 0) {
            Response::error('Valid ticket ID is required.', 422);
        }

        try {
            $detail = $this->complaintService->replyAsMerchant(
                (int) $merchant['id'],
                (int) $user['id'],
                (string) $user['name'],
                $ticketId,
                $message,
                $files
            );

            Response::success(
                data: $detail,
                message: 'Reply posted successfully.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    public function downloadAttachment(): never
    {
        $merchant = RequestContext::merchant();
        if ($merchant === null) {
            Response::unauthorized('Unauthenticated.');
        }

        $id = (int) Request::query('id', 0);
        if ($id <= 0) {
            Response::error('Valid attachment ID is required.', 422);
        }

        $att = $this->complaintService->getAttachmentForDownload((int) $merchant['id'], $id);
        if ($att === null) {
            Response::notFound('Attachment not found.');
        }

        $fullPath = STORAGE_PATH . DIRECTORY_SEPARATOR . 'complaints' . DIRECTORY_SEPARATOR . basename((string) $att['stored_name']);
        if (!is_file($fullPath)) {
            Response::notFound('Attachment file missing on server.');
        }

        header('Content-Type: ' . $att['mime_type']);
        header('Content-Disposition: attachment; filename="' . rawurlencode(basename((string) $att['original_name'])) . '"');
        header('Content-Length: ' . filesize($fullPath));
        header('X-Content-Type-Options: nosniff');
        readfile($fullPath);
        exit;
    }

    private function normalizeUploadedFiles(string $field): array
    {
        if (!isset($_FILES[$field])) {
            return [];
        }

        $entry = $_FILES[$field];
        if (!is_array($entry['name'])) {
            return [$entry];
        }

        $files = [];
        $count = count($entry['name']);
        for ($i = 0; $i < $count; $i++) {
            $files[] = [
                'name' => $entry['name'][$i],
                'type' => $entry['type'][$i],
                'tmp_name' => $entry['tmp_name'][$i],
                'error' => $entry['error'][$i],
                'size' => $entry['size'][$i],
            ];
        }
        return $files;
    }
}
