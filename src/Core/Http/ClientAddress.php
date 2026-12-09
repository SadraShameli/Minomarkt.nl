<?php

declare(strict_types=1);

namespace App\Core\Http;

final class ClientAddress
{
    private const string UNKNOWN = 'unknown';

    private const int IPV6_PREFIX_BYTES = 8;

    private const string IPV4_MAPPED_IPV6_PREFIX = "\0\0\0\0\0\0\0\0\0\0\xff\xff";

    public static function forRateLimiting(): string
    {
        $ip = rest_is_ip_address((string) ($_SERVER['REMOTE_ADDR'] ?? ''));

        if (!is_string($ip)) {
            return self::UNKNOWN;
        }

        if (!str_contains($ip, ':')) {
            return $ip;
        }

        $packed = inet_pton($ip);

        if ($packed === false) {
            return self::UNKNOWN;
        }

        if (str_starts_with($packed, self::IPV4_MAPPED_IPV6_PREFIX)) {
            $mapped = inet_ntop(substr($packed, 12));

            return $mapped !== false ? $mapped : self::UNKNOWN;
        }

        return (string) inet_ntop(substr($packed, 0, self::IPV6_PREFIX_BYTES) . str_repeat("\0", 16 - self::IPV6_PREFIX_BYTES));
    }
}
