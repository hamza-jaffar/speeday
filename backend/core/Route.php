<?php

declare(strict_types=1);

namespace Core;
final class Route
{
    private array $middlewares = [];

    public function __construct(private array $action) {}

    public function middleware(string ...$middlewares): self
    {
        foreach ($middlewares as $middleware) {
            $this->middlewares[] = $middleware;
        }

        return $this;
    }

    public function getAction(): array
    {
        return $this->action;
    }

    public function getMiddlewares(): array
    {
        return $this->middlewares;
    }
}