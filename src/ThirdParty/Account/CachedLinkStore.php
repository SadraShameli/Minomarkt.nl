<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

final class CachedLinkStore implements AccountLinkStore
{
    public function put(string $key, array $payload, int $seconds): bool
    {
        return Cache::for(CacheGroup::MagicToken, $seconds)->set($key, $payload);
    }

    public function get(string $key): ?array
    {
        $payload = Cache::for(CacheGroup::MagicToken)->get($key);

        return is_array($payload) ? $payload : null;
    }

    public function forget(string $key): void
    {
        Cache::for(CacheGroup::MagicToken)->delete($key);
    }
}
