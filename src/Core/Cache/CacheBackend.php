<?php

declare(strict_types=1);

namespace App\Core\Cache;

enum CacheBackend
{
    case Object;
    case Transient;
    case Memory;
    case Null;

    public static function detect(CacheConfig $config): self
    {
        if (self::isCacheDisabled() && !$config->group->holdsState()) {
            return self::Null;
        }

        if (function_exists('wp_using_ext_object_cache') && wp_using_ext_object_cache()) {
            return self::Object;
        }

        return $config->fallbackToTransient ? self::Transient : self::Memory;
    }

    public function create(CacheConfig $config): CacheStore
    {
        return match ($this) {
            self::Object => new ObjectCache($config),
            self::Transient => new TransientCache($config),
            self::Memory => new MemoryCache($config),
            self::Null => new NoCache($config),
        };
    }

    public function counter(CacheConfig $config): CacheCounter
    {
        return match ($this) {
            self::Object => self::supportsAtomicObjectCacheIncrement() ? new ObjectCacheCounter($config) : new DatabaseCounter($config),
            self::Transient, self::Memory, self::Null => new DatabaseCounter($config),
        };
    }

    public static function isCacheDisabled(): bool
    {
        return defined('MINO_CACHE_DISABLED') && constant('MINO_CACHE_DISABLED') === true;
    }

    private static function supportsAtomicObjectCacheIncrement(): bool
    {
        return defined('MINO_OBJECT_CACHE_ATOMIC_INCR') && constant('MINO_OBJECT_CACHE_ATOMIC_INCR') === true;
    }
}
