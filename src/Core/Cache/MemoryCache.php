<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class MemoryCache extends BaseCache
{
    /** @var array<string, mixed> */
    private array $store = [];

    public function get(string $key): mixed
    {
        return $this->store[$this->namespacedKey($key)] ?? null;
    }

    public function set(string $key, mixed $value, ?int $ttl = null): bool
    {
        $this->store[$this->namespacedKey($key)] = $value;

        return true;
    }

    public function add(string $key, mixed $value, ?int $ttl = null): bool
    {
        $namespaced = $this->namespacedKey($key);
        if (array_key_exists($namespaced, $this->store)) {
            return false;
        }

        $this->store[$namespaced] = $value;

        return true;
    }

    public function delete(string $key): bool
    {
        unset($this->store[$this->namespacedKey($key)]);

        return true;
    }

    public function exists(string $key): bool
    {
        return array_key_exists($this->namespacedKey($key), $this->store);
    }

    public function clear(): bool
    {
        $this->store = [];

        return true;
    }
}
