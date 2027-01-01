<?php

declare(strict_types = 1);

namespace Core;

final class RequestContext
{
    private static ?array $user = null;
    private static ?array $merchant = null;
    private static ?array $apiKey = null;

    public static function setAuthenticatedUser(
        array $user,
        array $merchant
    ): void
    {
        self::$user = $user;
        self::$merchant = $merchant;
        self::$apiKey = null;
    }

    public static function setAuthenticatedApiKey(
        array $merchant,
        array $apiKey
    ): void
    {
        self::$user = null;
        self::$merchant = $merchant;
        self::$apiKey = $apiKey;
    }

    public static function user(): ?array
    {
        return self::$user;
    }

    public static function merchant(): ?array
    {
        return self::$merchant;
    }

    public static function apiKey(): ?array
    {
        return self::$apiKey;
    }

    public static function isApiKeyAuth(): bool
    {
        return self::$apiKey !== null;
    }

    public static function hasScope(string $scope): bool
    {
        if (self::$apiKey === null) {
            return false;
        }

        $scopes = self::$apiKey['scopes'] ?? [];

        return is_array($scopes) && in_array($scope, $scopes, true);
    }

    public static function clear(): void
    {
        self::$user = null;
        self::$merchant = null;
        self::$apiKey = null;
    }
}