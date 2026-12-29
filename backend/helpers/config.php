<?php

declare(strict_types=1);

function config(string $key, mixed $default = null): mixed
{
    static $config = [];

    $segments = explode('.', $key);

    $file = array_shift($segments);

    if (!isset($config[$file])) {
        $path = __DIR__ . '/../config/' . $file . '.php';

        if (!file_exists($path)) {
            return $default;
        }

        $config[$file] = require $path;
    }

    foreach ($segments as $segment) {
        if (!is_array($value) || !array_key_exists($segment, $value)) {
            return $default;
        }

        $value = $value[$segment];
    }

    return $value;
}