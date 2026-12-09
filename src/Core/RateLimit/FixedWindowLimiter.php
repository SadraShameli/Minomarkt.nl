<?php

declare(strict_types=1);

namespace App\Core\RateLimit;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheCounter;
use App\Core\Cache\CacheGroup;

final class FixedWindowLimiter
{
    private const string LOG_FORMAT = '[Mino rate limit] scope=%s counter failed, failing %s: %s: %s';

    public static function tooManyRequests(RateLimitScope $scope, string $subject): bool
    {
        return self::hit($scope, $subject) > $scope->limit();
    }

    public static function hit(RateLimitScope $scope, string $subject): int
    {
        try {
            return self::counter()->increment(self::key($scope->value, $subject), $scope->windowSeconds());
        } catch (\Throwable $e) {
            return self::blocksOnFailure($scope, $e) ? $scope->limit() + 1 : 0;
        }
    }

    public static function isLimited(RateLimitScope $scope, string $subject): bool
    {
        try {
            return self::counter()->current(self::key($scope->value, $subject)) >= $scope->limit();
        } catch (\Throwable $e) {
            return self::blocksOnFailure($scope, $e);
        }
    }

    private static function key(string $bucket, string $subject): string
    {
        return $bucket . '_' . md5($subject);
    }

    private static function counter(): CacheCounter
    {
        return Cache::counter(CacheGroup::RateLimit);
    }

    private static function blocksOnFailure(RateLimitScope $scope, \Throwable $e): bool
    {
        $mode = $scope->failureMode();

        error_log(sprintf(self::LOG_FORMAT, $scope->value, $mode->value, $e::class, $e->getMessage()));

        return $mode->blocks();
    }
}
