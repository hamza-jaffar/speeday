<?php

declare(strict_types=1);

namespace Core;

use JsonException;

final class Request
{
    private static ?array $jsonBody = null;

    /**
     * Get the HTTP request method.
     */
    public static function method(): string
    {
        return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    }

    /**
     * Get the request path without query parameters.
     */
    public static function path(): string
    {
        $uri = $_SERVER['REQUEST_URI'] ?? '/';

        $path = parse_url($uri, PHP_URL_PATH);

        return '/' . trim((string)$path, '/');
    }

    /**
     * Check the HTTP request method.
     */
    public static function isMethod(string $method): bool
    {
        return self::method() === strtoupper($method);
    }

    /**
     * Get a request header.
     */
    public static function header(string $name): ?string
    {
        $headers = function_exists('getallheaders')
            ? getallheaders()
            : [];

        foreach ($headers as $key => $value) {
            if (strcasecmp($key, $name) === 0) {
                return trim((string)$value);
            }
        }

        // Fallback for common headers.
        $serverKey = 'HTTP_' . strtoupper(
                str_replace('-', '_', $name)
            );

        if (isset($_SERVER[$serverKey])) {
            return trim((string)$_SERVER[$serverKey]);
        }

        return null;
    }

    /**
     * Get the Content-Type header.
     */
    public static function contentType(): string
    {
        return strtolower(
            trim(explode(';', self::header('Content-Type') ?? '')[0])
        );
    }

    /**
     * Check whether the request contains JSON.
     */
    public static function expectsJson(): bool
    {
        return self::contentType() === 'application/json';
    }

    /**
     * Read and decode the JSON request body.
     *
     * @throws JsonException
     */
    public static function json(): array
    {
        if (self::$jsonBody !== null) {
            return self::$jsonBody;
        }

        if (!self::expectsJson()) {
            Response::error(
                'Content-Type must be application/json.',
                415
            );
        }

        $rawBody = file_get_contents('php://input');

        if ($rawBody === false || trim($rawBody) === '') {
            self::$jsonBody = [];

            return self::$jsonBody;
        }

        try {
            $data = json_decode(
                $rawBody,
                true,
                512,
                JSON_THROW_ON_ERROR
            );
        } catch (JsonException) {
            Response::error('Invalid JSON request body.', 400);
        }

        if (!is_array($data)) {
            Response::error(
                'JSON request body must be an object.',
                400
            );
        }

        self::$jsonBody = $data;

        return self::$jsonBody;
    }

    /**
     * Get a value from the JSON request body.
     */
    public static function input(
        string $key,
        mixed  $default = null
    ): mixed
    {
        return self::json()[$key] ?? $default;
    }

    /**
     * Get query string parameters.
     */
    public static function query(
        ?string $key = null,
        mixed   $default = null
    ): mixed
    {
        if ($key === null) {
            return $_GET;
        }

        return $_GET[$key] ?? $default;
    }

    /**
     * Get the client's IP address.
     *
     * Do not trust forwarded IP headers unless supplied
     * by a trusted reverse proxy.
     */
    public static function ip(): ?string
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? null;

        return $ip !== null && filter_var($ip, FILTER_VALIDATE_IP)
            ? $ip
            : null;
    }

    /**
     * Get the user agent.
     */
    public static function userAgent(): ?string
    {
        $agent = $_SERVER['HTTP_USER_AGENT'] ?? null;

        return $agent !== null
            ? mb_substr($agent, 0, 500)
            : null;
    }

    /**
     * Get the current request URL path.
     */
    public static function url(): string
    {
        return self::path();
    }
}
