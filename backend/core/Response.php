<?php

declare(strict_types=1);

namespace Core;
final class Response
{
    /**
     * Send a successful JSON response.
     */
    public static function success(
        mixed  $data = null,
        string $message = 'Request successful.',
        int    $statusCode = 200
    ): never
    {
        self::send([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $statusCode);
    }

    /**
     * Send an error JSON response.
     */
    public static function error(
        string $message = 'Something went wrong.',
        int    $statusCode = 400,
        array  $errors = []
    ): never
    {
        self::send([
            'success' => false,
            'message' => $message,
            'errors' => empty($errors) ? null : $errors,
        ], $statusCode);
    }

    /**
     * Send a validation error response.
     */
    public static function validation(
        array  $errors,
        string $message = 'Validation failed.'
    ): never
    {
        self::error($message, 422, $errors);
    }

    /**
     * Send an unauthorized response.
     */
    public static function unauthorized(
        string $message = 'Authentication required.'
    ): never
    {
        self::error($message, 401);
    }

    /**
     * Send a forbidden response.
     */
    public static function forbidden(
        string $message = 'You do not have permission to perform this action.'
    ): never
    {
        self::error($message, 403);
    }

    /**
     * Send a not found response.
     */
    public static function notFound(
        string $message = 'Resource not found.'
    ): never
    {
        self::error($message, 404);
    }

    /**
     * Send a server error response.
     */
    public static function serverError(
        string $message = 'Internal server error.'
    ): never
    {
        self::error($message, 500);
    }

    /**
     * Send JSON and terminate execution.
     */
    private static function send(
        array $payload,
        int   $statusCode
    ): never
    {
        if (headers_sent()) {
            throw new RuntimeException(
                'Cannot send JSON response: headers already sent.'
            );
        }

        http_response_code($statusCode);

        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, private');

        echo json_encode(
            $payload,
            JSON_UNESCAPED_UNICODE |
            JSON_UNESCAPED_SLASHES |
            JSON_INVALID_UTF8_SUBSTITUTE
        );

        exit;
    }
}
