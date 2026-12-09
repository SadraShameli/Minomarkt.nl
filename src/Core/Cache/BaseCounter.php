<?php

declare(strict_types=1);

namespace App\Core\Cache;

abstract class BaseCounter implements CacheCounter
{
    public function __construct(protected readonly CacheConfig $config)
    {
    }

    final protected function namespacedKey(string $key): string
    {
        $namespaced = $this->config->group->value . '_' . $key;

        if (strlen($namespaced) <= $this->maxKeyLength()) {
            return $namespaced;
        }

        return $this->config->group->value . '_' . hash('sha256', $key);
    }

    final protected function clampWindow(int $windowSeconds): int
    {
        return max(1, $windowSeconds);
    }

    protected function maxKeyLength(): int
    {
        return PHP_INT_MAX;
    }
}
