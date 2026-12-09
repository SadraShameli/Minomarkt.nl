<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

final class OpaqueArgumentStore
{
    private const KEY_PREFIX = 'arg_';

    private const TOKEN_PATTERN = '/^[0-9a-f]{16}$/';

    public static function put(string $value, int $ttlSeconds = HOUR_IN_SECONDS): string
    {
        $token = bin2hex(random_bytes(8));
        Cache::for(CacheGroup::AdminConfirm)->set(self::KEY_PREFIX . $token, $value, max(1, $ttlSeconds));

        return $token;
    }

    public static function get(string $token): ?string
    {
        if (preg_match(self::TOKEN_PATTERN, $token) !== 1) {
            return null;
        }

        $value = Cache::for(CacheGroup::AdminConfirm)->get(self::KEY_PREFIX . $token);

        return is_string($value) ? $value : null;
    }
}
