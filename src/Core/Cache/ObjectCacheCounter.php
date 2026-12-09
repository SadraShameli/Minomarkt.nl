<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class ObjectCacheCounter extends BaseCounter
{
    public function increment(string $key, int $windowSeconds): int
    {
        try {
            return $this->incrementViaObjectCache($key, $windowSeconds);
        } catch (\Throwable) {
            return $this->fallback()->increment($key, $windowSeconds);
        }
    }

    public function current(string $key): int
    {
        try {
            $found = false;
            $value = wp_cache_get($this->namespacedKey($key), $this->config->group->value, false, $found);

            return $found && is_numeric($value) ? (int) $value : 0;
        } catch (\Throwable) {
            return $this->fallback()->current($key);
        }
    }

    private function incrementViaObjectCache(string $key, int $windowSeconds): int
    {
        $namespaced = $this->namespacedKey($key);
        $group = $this->config->group->value;
        $window = $this->clampWindow($windowSeconds);

        wp_cache_add($namespaced, 0, $group, $window);
        $count = wp_cache_incr($namespaced, 1, $group);

        if ($count === false) {
            wp_cache_add($namespaced, 0, $group, $window);
            $count = wp_cache_incr($namespaced, 1, $group);
        }

        return $count === false ? 1 : $count;
    }

    private function fallback(): DatabaseCounter
    {
        return new DatabaseCounter($this->config);
    }
}
