<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class NoCache extends BaseCache
{
    public function get(string $key): mixed
    {
        return null;
    }

    public function set(string $key, mixed $value, ?int $ttl = null): bool
    {
        return true;
    }

    public function add(string $key, mixed $value, ?int $ttl = null): bool
    {
        return true;
    }

    public function delete(string $key): bool
    {
        return true;
    }

    public function exists(string $key): bool
    {
        return false;
    }

    public function clear(): bool
    {
        return true;
    }
}
