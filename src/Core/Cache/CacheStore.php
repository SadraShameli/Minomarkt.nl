<?php

declare(strict_types=1);

namespace App\Core\Cache;

interface CacheStore
{
    public function get(string $key): mixed;

    public function set(string $key, mixed $value, ?int $ttl = null): bool;

    public function add(string $key, mixed $value, ?int $ttl = null): bool;

    public function delete(string $key): bool;

    public function clear(): bool;

    public function exists(string $key): bool;

    /**
     * @template T
     * @param callable(): T $producer
     * @return T
     */
    public function remember(string $key, callable $producer, ?int $ttl = null): mixed;
}
