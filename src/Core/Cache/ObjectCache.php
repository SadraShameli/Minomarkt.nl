<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class ObjectCache extends BaseCache
{
    private const string GENERATION_KEY = 'mino_generation';

    private const string GENERATION_SEPARATOR = ':';

    private const int UNBOUNDED_GENERATION_TTL = DAY_IN_SECONDS;

    private const string SERIALIZED_FALSE = 'b:0;';

    private readonly TransientCache $fallback;

    public function __construct(CacheConfig $config)
    {
        parent::__construct($config);

        $this->fallback = new TransientCache($config);
    }

    public function get(string $key): mixed
    {
        if (!$this->usingObjectCache()) {
            return $this->fallback->get($key);
        }

        $found = false;
        $stored = wp_cache_get($this->storageKey($key), $this->config->group->value, false, $found);

        return $found ? $this->decode($key, $stored) : null;
    }

    public function set(string $key, mixed $value, ?int $ttl = null): bool
    {
        if (!$this->usingObjectCache()) {
            return $this->fallback->set($key, $value, $ttl);
        }

        return wp_cache_set($this->storageKey($key), serialize($value), $this->config->group->value, $this->storageTtl($ttl));
    }

    public function add(string $key, mixed $value, ?int $ttl = null): bool
    {
        if (!$this->usingObjectCache()) {
            return $this->fallback->add($key, $value, $ttl);
        }

        return wp_cache_add($this->storageKey($key), serialize($value), $this->config->group->value, $this->storageTtl($ttl));
    }

    public function delete(string $key): bool
    {
        if (!$this->usingObjectCache()) {
            return $this->fallback->delete($key);
        }

        return wp_cache_delete($this->storageKey($key), $this->config->group->value);
    }

    public function exists(string $key): bool
    {
        if (!$this->usingObjectCache()) {
            return $this->fallback->exists($key);
        }

        $found = false;
        wp_cache_get($this->storageKey($key), $this->config->group->value, false, $found);

        return $found === true;
    }

    public function clear(): bool
    {
        if (!$this->usingObjectCache()) {
            return $this->fallback->clear();
        }

        if ($this->supportsGroupFlush()) {
            return wp_cache_flush_group($this->config->group->value);
        }

        return wp_cache_set(self::GENERATION_KEY, $this->newGeneration(), $this->config->group->value);
    }

    private function decode(string $key, mixed $stored): mixed
    {
        if (!is_string($stored)) {
            return null;
        }

        $value = unserialize($stored);
        if ($value === false && $stored !== self::SERIALIZED_FALSE) {
            error_log(sprintf('[Mino Cache] unreadable entry %s in %s, recomputing', $key, $this->config->group->value));

            return null;
        }

        return $value;
    }

    private function storageKey(string $key): string
    {
        return $this->supportsGroupFlush() ? $key : $this->generation() . self::GENERATION_SEPARATOR . $key;
    }

    private function storageTtl(?int $ttl): int
    {
        $resolved = $this->resolveTtl($ttl);

        return $resolved > 0 || $this->supportsGroupFlush() ? $resolved : self::UNBOUNDED_GENERATION_TTL;
    }

    private function generation(): string
    {
        $found = false;
        $generation = wp_cache_get(self::GENERATION_KEY, $this->config->group->value, false, $found);
        if ($found && is_string($generation) && $generation !== '') {
            return $generation;
        }

        $generation = $this->newGeneration();
        if (wp_cache_add(self::GENERATION_KEY, $generation, $this->config->group->value)) {
            return $generation;
        }

        $stored = wp_cache_get(self::GENERATION_KEY, $this->config->group->value, true);

        return is_string($stored) && $stored !== '' ? $stored : $generation;
    }

    private function newGeneration(): string
    {
        return bin2hex(random_bytes(6));
    }

    private function supportsGroupFlush(): bool
    {
        return function_exists('wp_cache_flush_group') && wp_cache_supports('flush_group');
    }

    private function usingObjectCache(): bool
    {
        return function_exists('wp_using_ext_object_cache') && wp_using_ext_object_cache();
    }
}
