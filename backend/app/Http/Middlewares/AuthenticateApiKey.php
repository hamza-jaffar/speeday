<?php

declare(strict_types=1);

namespace Http\Middlewares;

use Core\Request;
use Core\RequestContext;
use Core\Response;
use Database;
use Service\ApiKey\ApiKeyService;

/**
 * Dedicated API Key authentication middleware for external integrations.
 *
 * Expects: Authorization: Bearer spd_live_<48-hex-chars>
 *
 * Completely separate from session-based Authenticate middleware.
 */
class AuthenticateApiKey
{
    private const MAX_REQUESTS_PER_MINUTE = 120;
    private const MAX_FAILED_PER_MINUTE = 30;
    private const WINDOW_SECONDS = 60;

    private ApiKeyService $apiKeyService;

    public function __construct(Database $db)
    {
        $this->apiKeyService = new ApiKeyService($db);
    }

    public function handle(): void
    {
        RequestContext::clear();

        $ip = Request::ip() ?? 'unknown';

        // Enforce rate limit for failed authentication attempts
        if ($this->isRateLimited('auth_fail_' . $ip, self::MAX_FAILED_PER_MINUTE)) {
            Response::error(
                message: 'Too many failed API authentication attempts. Please try again later.',
                statusCode: 429
            );
        }

        // Enforce general API key request rate limit
        if ($this->isRateLimited('api_req_' . $ip, self::MAX_REQUESTS_PER_MINUTE)) {
            Response::error(
                message: 'API rate limit exceeded. Please try again later.',
                statusCode: 429
            );
        }

        $token = $this->extractBearerToken();

        if ($token === null) {
            $this->recordRateLimitHit('auth_fail_' . $ip);
            Response::unauthorized('Missing or malformed API key credentials.');
        }

        $authenticated = $this->apiKeyService->authenticateBearerToken($token);

        if ($authenticated === null) {
            $this->recordRateLimitHit('auth_fail_' . $ip);
            Response::unauthorized('Invalid, revoked, or expired API key.');
        }

        $this->recordRateLimitHit('api_req_' . $ip);

        RequestContext::setAuthenticatedApiKey(
            $authenticated['merchant'],
            $authenticated['api_key']
        );
    }

    /**
     * Strictly extract a Bearer token from the Authorization header.
     */
    private function extractBearerToken(): ?string
    {
        $header = Request::header('Authorization');

        // Fallback for Apache/CGI environments that strip Authorization header
        if ($header === null || $header === '') {
            $header = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? null;
        }

        if ($header === null) {
            return null;
        }

        $header = trim($header);

        if (!preg_match('/^Bearer\s+(\S+)$/i', $header, $matches)) {
            return null;
        }

        return $matches[1];
    }

    private function rateLimitFile(string $bucket): string
    {
        $dir = defined('STORAGE_PATH')
            ? STORAGE_PATH . '/rate_limits'
            : sys_get_temp_dir() . '/speeday_rate_limits';

        if (!is_dir($dir)) {
            @mkdir($dir, 0750, true);
        }

        return $dir . '/' . hash('sha256', $bucket) . '.json';
    }

    private function isRateLimited(string $bucket, int $limit): bool
    {
        $file = $this->rateLimitFile($bucket);
        if (!is_file($file)) {
            return false;
        }

        $raw = @file_get_contents($file);
        if ($raw === false) {
            return false;
        }

        $data = json_decode($raw, true);
        if (!is_array($data)) {
            return false;
        }

        $windowStart = (int) ($data['window_start'] ?? 0);
        $count = (int) ($data['count'] ?? 0);

        if ((time() - $windowStart) >= self::WINDOW_SECONDS) {
            return false;
        }

        return $count >= $limit;
    }

    private function recordRateLimitHit(string $bucket): void
    {
        $file = $this->rateLimitFile($bucket);
        $now = time();
        $windowStart = $now;
        $count = 1;

        if (is_file($file)) {
            $raw = @file_get_contents($file);
            $data = $raw !== false ? json_decode($raw, true) : null;

            if (is_array($data) && ($now - (int) ($data['window_start'] ?? 0)) < self::WINDOW_SECONDS) {
                $windowStart = (int) $data['window_start'];
                $count = (int) ($data['count'] ?? 0) + 1;
            }
        }

        @file_put_contents(
            $file,
            json_encode(['window_start' => $windowStart, 'count' => $count]),
            LOCK_EX
        );
    }
}
