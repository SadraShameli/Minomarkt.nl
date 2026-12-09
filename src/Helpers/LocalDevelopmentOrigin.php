<?php

declare(strict_types=1);

namespace App\Helpers;

final class LocalDevelopmentOrigin
{
    private const string VARIABLE = 'MINOMARKT_LOCAL_AUTH_ORIGIN';

    public static function configured(string $environment): ?string
    {
        if ($environment !== 'development') {
            return null;
        }
        $origin = getenv(self::VARIABLE);
        if ($origin === false || $origin === '') {
            return null;
        }
        if (preg_match('#\Ahttp://localhost:([0-9]{4,5})\z#D', $origin, $matches) !== 1
            || (int) $matches[1] < 1024 || (int) $matches[1] > 65535) {
            throw new InvalidLocalDevelopmentOrigin();
        }

        return $origin;
    }

    public static function forRequest(string $environment): ?string
    {
        $origin = self::configured($environment);
        $host = $_SERVER['HTTP_HOST'] ?? null;
        if ($origin === null || !is_string($host) || !hash_equals(substr($origin, strlen('http://')), $host)) {
            return null;
        }

        return $origin;
    }
}
