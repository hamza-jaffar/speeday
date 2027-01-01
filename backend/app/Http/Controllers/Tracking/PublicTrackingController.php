<?php

declare(strict_types=1);

namespace Http\Controllers\Tracking;

use Core\Request;
use Core\Response;
use Database;
use DomainException;
use Service\Tracking\PublicTrackingService;

/**
 * Unauthenticated public tracking endpoint with IP rate limiting and strict privacy DTOs.
 */
class PublicTrackingController
{
    private const MAX_REQUESTS_PER_MINUTE = 60;
    private const WINDOW_SECONDS = 60;

    private PublicTrackingService $trackingService;

    public function __construct(Database $db)
    {
        $this->trackingService = new PublicTrackingService($db);
    }

    public function lookup(): never
    {
        $ip = Request::ip() ?? 'unknown';
        if ($this->checkAndRecordRateLimit('track_' . $ip)) {
            Response::error('Too many tracking requests. Please wait a minute and try again.', 429);
        }

        $cn = trim((string) Request::query('cn', ''));
        $query = trim((string) Request::query('q', ''));
        $city = Request::query('city');

        if ($cn !== '') {
            $detail = $this->trackingService->findByTrackingNumber($cn);
            if ($detail === null) {
                Response::notFound('No shipment found matching this tracking number.');
            }
            Response::success(
                data: [
                    'exact_match' => true,
                    'shipment' => $detail,
                    'matches' => [$detail['summary']],
                ],
                message: 'Shipment tracking retrieved successfully.'
            );
        }

        if ($query === '') {
            Response::validation(['q' => ['Please enter a tracking number, phone, receiver name, or order reference.']]);
        }

        try {
            $result = $this->trackingService->search($query, is_string($city) ? $city : null);
            Response::success(
                data: $result,
                message: empty($result['matches'])
                    ? 'No matching shipments found.'
                    : 'Tracking lookup completed.'
            );
        } catch (DomainException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    private function checkAndRecordRateLimit(string $bucket): bool
    {
        $dir = defined('STORAGE_PATH') ? STORAGE_PATH . '/rate_limits' : sys_get_temp_dir() . '/speeday_rate_limits';
        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }
        $file = $dir . '/' . hash('sha256', $bucket) . '.json';
        $now = time();
        $windowStart = $now;
        $count = 1;

        if (is_file($file)) {
            $data = json_decode((string) @file_get_contents($file), true);
            if (is_array($data) && ($now - (int) ($data['window_start'] ?? 0)) < self::WINDOW_SECONDS) {
                $windowStart = (int) $data['window_start'];
                $count = (int) ($data['count'] ?? 0) + 1;
                if ($count > self::MAX_REQUESTS_PER_MINUTE) {
                    return true;
                }
            }
        }

        @file_put_contents($file, json_encode(['window_start' => $windowStart, 'count' => $count]), LOCK_EX);
        return false;
    }
}
