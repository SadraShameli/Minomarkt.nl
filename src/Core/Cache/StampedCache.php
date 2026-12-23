<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\ThemeRevision;

final readonly class StampedCache
{
    private const string STAMP = 'stamp';

    private function __construct(private CacheStore $store, private string $prefix)
    {
    }

    public static function open(CacheGroup $group, int $ttlSeconds): self
    {
        $store = Cache::for($group, $ttlSeconds);

        return new self($store, self::stamp($store) . (ThemeRevision::current() ?? ''));
    }

    public static function expire(CacheGroup $group): void
    {
        Cache::for($group)->delete(self::STAMP);
    }

    public function get(string $key): mixed
    {
        return $this->store->get($this->stamped($key));
    }

    public function set(string $key, mixed $value): void
    {
        $this->store->set($this->stamped($key), $value);
    }

    /**
     * @template T
     * @param callable(): T $producer
     * @return T
     */
    public function remember(string $key, callable $producer): mixed
    {
        return $this->store->remember($this->stamped($key), $producer);
    }

    private function stamped(string $key): string
    {
        return hash('xxh128', $this->prefix . $key);
    }

    private static function stamp(CacheStore $store): string
    {
        $stamp = $store->get(self::STAMP);
        if (is_string($stamp)) {
            return $stamp;
        }

        $fresh = bin2hex(random_bytes(8));
        $store->add(self::STAMP, $fresh, DAY_IN_SECONDS);

        return $fresh;
    }
}
