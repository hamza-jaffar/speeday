<?php

declare(strict_types = 1);

namespace Core;

final class RequestContext
{
    private static ?array $user = null;
    private static ?array $merchant = null;

    public static function setAuthenticatedUser(
        array $user,
        array $merchant
    ): void
    {
        self::$user = $user;
        self::$merchant = $merchant;
    }

    public static function user(): ?array
    {
        return self::$user;
    }

    public static function merchant(): ?array
    {
        return self::$merchant;
    }

    public static function clear(): void
    {
        self::$user = null;
        self::$merchant = null;
    }
}