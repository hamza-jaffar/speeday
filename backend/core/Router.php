<?php

declare(strict_types=1);

namespace Core;

use Closure;

final class Router
{
    private array $routes = [];

    private Closure $controllerResolver;

    public function __construct(callable $controllerResolver)
    {
        $this->controllerResolver = Closure::fromCallable($controllerResolver);
    }

    public function get(string $uri, array $action): void
    {
        $this->add('GET', $uri, $action);
    }

    public function post(string $uri, array $action): void
    {
        $this->add('POST', $uri, $action);
    }

    public function put(string $uri, array $action): void
    {
        $this->add('PUT', $uri, $action);
    }

    public function patch(string $uri, array $action): void
    {
        $this->add('PATCH', $uri, $action);
    }

    public function delete(string $uri, array $action): void
    {
        $this->add('DELETE', $uri, $action);
    }

    private function add(
        string $method,
        string $uri,
        array $action
    ): void {
        $uri = $this->normalizeUri($uri);

        $this->routes[$method][$uri] = $action;
    }

    public function dispatch(
        string $method,
        string $uri
    ): void {
        $uri = $this->normalizeUri($uri);

        $action = $this->routes[$method][$uri] ?? null;

        if ($action === null) {
            \Core\Response::notFound('Route not found.');
        }

        [$controllerClass, $controllerMethod] = $action;

        $controller = ($this->controllerResolver)(
            $controllerClass
        );

        if (!method_exists($controller, $controllerMethod)) {
            throw new \RuntimeException(
                "Controller method {$controllerMethod} does not exist."
            );
        }

        $controller->$controllerMethod();
    }

    private function normalizeUri(string $uri): string
    {
        $path = '/' . trim($uri, '/');

        return $path === '' ? '/' : $path;
    }
}