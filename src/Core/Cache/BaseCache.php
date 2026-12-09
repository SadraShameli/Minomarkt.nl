<?php

declare(strict_types=1);

namespace App\Core\Cache;

abstract class BaseCache implements CacheStore
{
    public function __construct(protected readonly CacheConfig $config)
    {
    }

    /**
     * @template T
     * @param callable(): T $producer
     * @return T
     */
    final public function remember(string $key, callable $producer, ?int $ttl = null): mixed
    {
        $cached = $this->get($key);

        if ($cached !== null) {
            /** @var T $cached */
            return $cached;
        }

        $value = $producer();

        if ($value !== null) {
            $this->set($key, $value, $ttl);
        }

        return $value;
    }

    final protected function namespacedKey(string $key): string
    {
        return $this->config->group->value . '_' . $key;
    }

    final protected function resolveTtl(?int $ttl): int
    {
        return $ttl ?? $this->config->ttlSeconds ?? 0;
    }
}
