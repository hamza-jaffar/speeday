<?php

declare(strict_types=1);

namespace Core;

use Closure;
use RuntimeException;

final class Router
{
    private array $routes = [];

    private Closure $controllerResolver;

    public function __construct(callable $controllerResolver)
    {
        $this->controllerResolver = $controllerResolver(...);
    }

    public function get(string $uri, array $action): Route
    {
        return $this->add('GET', $uri, $action);
    }

    public function post(string $uri, array $action): Route
    {
        return $this->add('POST', $uri, $action);
    }

    public function put(string $uri, array $action): Route
    {
        return $this->add('PUT', $uri, $action);
    }

    public function patch(string $uri, array $action): Route
    {
        return $this->add('PATCH', $uri, $action);
    }

    public function delete(string $uri, array $action): Route
    {
        return $this->add('DELETE', $uri, $action);
    }

    private function add(
        string $method,
        string $uri,
        array $action
    ): Route
    {
        $uri = $this->normalizeUri($uri);

        $route = new Route($action);

        $this->routes[$method][$uri] = $route;

        return $route;
    }

    public function dispatch(
        string $method,
        string $uri
    ): void {
        $uri = $this->normalizeUri($uri);
        $method = strtoupper($method);

        $route = $this->routes[$method][$uri] ?? null;

        if ($route === null) {
            Response::notFound('Route not found.');
        }

        // Execute middleware before the controller.
        foreach ($route->getMiddlewares() as $middlewareClass) {

            if (!class_exists($middlewareClass)) {
                throw new RuntimeException(
                    "Middleware class {$middlewareClass} does not exist."
                );
            }

            $middleware = ($this->controllerResolver)($middlewareClass);

            if (!method_exists($middleware, 'handle')) {
                throw new RuntimeException(
                    "Middleware {$middlewareClass} must have a handle() method."
                );
            }

            $middleware->handle();
        }

        // Resolve controller.
        [$controllerClass, $controllerMethod] = $route->getAction();

        $controller = ($this->controllerResolver)(
            $controllerClass
        );

        if (!method_exists($controller, $controllerMethod)) {
            throw new RuntimeException(
                "Controller method {$controllerMethod} does not exist."
            );
        }

        // Execute controller method.
        $controller->$controllerMethod();
    }

    private function normalizeUri(string $uri): string
    {
        $path = '/' . trim($uri, '/');

        return $path === '' ? '/' : $path;
    }
}