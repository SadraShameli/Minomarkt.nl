<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class DatabaseCounter extends BaseCounter
{
    private const int MAX_COUNT = 32767;

    private const int WC_RATE_LIMIT_KEY_INDEX_LENGTH = 191;

    public function increment(string $key, int $windowSeconds): int
    {
        global $wpdb;

        $namespaced = $this->namespacedKey($key);
        $window = $this->clampWindow($windowSeconds);
        $now = time();

        $written = $wpdb->query($wpdb->prepare(
            "INSERT INTO {$wpdb->prefix}wc_rate_limits (rate_limit_key, rate_limit_expiry, rate_limit_remaining)
                VALUES (%s, %d, 1)
                ON DUPLICATE KEY UPDATE
                    rate_limit_remaining = IF(rate_limit_expiry < %d, 1, LEAST(rate_limit_remaining + 1, %d)),
                    rate_limit_expiry = IF(rate_limit_expiry < %d, VALUES(rate_limit_expiry), rate_limit_expiry)",
            $namespaced,
            $now + $window,
            $now,
            self::MAX_COUNT,
            $now,
        ));

        $writeError = $wpdb->last_error;

        if ($written === false || $writeError !== '') {
            throw new \RuntimeException('DatabaseCounter::increment write failed: ' . $writeError);
        }

        $value = $wpdb->get_var($wpdb->prepare(
            "SELECT rate_limit_remaining FROM {$wpdb->prefix}wc_rate_limits WHERE rate_limit_key = %s",
            $namespaced,
        ));

        $readError = $wpdb->last_error;

        if ($value === null || $readError !== '') {
            throw new \RuntimeException('DatabaseCounter::increment read-back failed: ' . $readError);
        }

        return (int) $value;
    }

    public function current(string $key): int
    {
        global $wpdb;

        $value = $wpdb->get_var($wpdb->prepare(
            "SELECT rate_limit_remaining FROM {$wpdb->prefix}wc_rate_limits WHERE rate_limit_key = %s AND rate_limit_expiry >= %d",
            $this->namespacedKey($key),
            time(),
        ));

        $readError = $wpdb->last_error;

        if ($readError !== '') {
            throw new \RuntimeException('DatabaseCounter::current failed: ' . $readError);
        }

        return $value !== null ? (int) $value : 0;
    }

    protected function maxKeyLength(): int
    {
        return self::WC_RATE_LIMIT_KEY_INDEX_LENGTH;
    }
}
