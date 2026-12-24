<?php

declare(strict_types=1);

namespace App\Profiling;

final class RestRoute
{
    private const string NAMED_GROUP = '/\(\?P<(\w+)>((?:[^()\\\\]|\\\\.|\((?2)\))*)\)/';

    private ?string $route = null;

    public function watch(): void
    {
        add_filter('rest_dispatch_request', $this->remember(...), PHP_INT_MIN, 3);
    }

    public function remember(mixed $result, \WP_REST_Request $request, string $route): mixed
    {
        $this->route ??= $route;

        return $result;
    }

    public function address(): ?string
    {
        return $this->route !== null ? (string) preg_replace(self::NAMED_GROUP, '{$1}', $this->route) : null;
    }
}
