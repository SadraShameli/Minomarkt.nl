<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class Cache
{
    /** @var array<string, CacheStore> */
    private static array $stores = [];

    /** @var array<string, CacheCounter> */
    private static array $counters = [];

    public static function for(CacheGroup $group, ?int $ttlSeconds = null, bool $fallbackToTransient = true): CacheStore
    {
        $signature = $group->value . '|' . ($ttlSeconds ?? -1) . '|' . ($fallbackToTransient ? '1' : '0');

        return self::$stores[$signature] ??= self::build($group, $ttlSeconds, $fallbackToTransient);
    }

    public static function counter(CacheGroup $group): CacheCounter
    {
        return self::$counters[$group->value] ??= self::buildCounter($group);
    }

    public static function flushGroup(CacheGroup $group): bool
    {
        return self::for($group)->clear();
    }

    public static function reset(): void
    {
        self::$stores = [];
        self::$counters = [];
    }

    private static function build(CacheGroup $group, ?int $ttlSeconds, bool $fallbackToTransient): CacheStore
    {
        $config = new CacheConfig($group, $fallbackToTransient, $ttlSeconds);

        return CacheBackend::detect($config)->create($config);
    }

    private static function buildCounter(CacheGroup $group): CacheCounter
    {
        $config = new CacheConfig($group);

        return CacheBackend::detect($config)->counter($config);
    }
}
