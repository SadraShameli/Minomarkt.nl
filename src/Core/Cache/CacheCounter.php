<?php

declare(strict_types=1);

namespace App\Core\Cache;

interface CacheCounter
{
    public function increment(string $key, int $windowSeconds): int;

    public function current(string $key): int;
}
