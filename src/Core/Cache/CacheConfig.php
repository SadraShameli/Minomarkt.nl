<?php

declare(strict_types=1);

namespace App\Core\Cache;

final readonly class CacheConfig
{
    public function __construct(
        public CacheGroup $group,
        public bool $fallbackToTransient = true,
        public ?int $ttlSeconds = null,
    ) {
    }
}
