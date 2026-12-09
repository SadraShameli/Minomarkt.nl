<?php

declare(strict_types=1);

namespace App\Helpers;

final class DatabaseLock
{
    private const MAX_NAME_LENGTH = 64;

    /**
     * @template T
     * @param \Closure(): T $work
     * @param \Closure(): T $busy
     * @return T
     */
    public static function run(DatabaseLockScope $scope, string $subject, \Closure $work, \Closure $busy): mixed
    {
        $lease = self::lease($scope, $subject);
        if ($lease === null) {
            return $busy();
        }

        try {
            return $work();
        } finally {
            $lease->release();
        }
    }

    public static function lease(DatabaseLockScope $scope, string $subject): ?DatabaseLockLease
    {
        $name = self::name($scope->lockName($subject));
        if (!self::acquire($name, $scope->waitSeconds())) {
            return null;
        }

        return new DatabaseLockLease(static function () use ($name): void {
            self::release($name);
        });
    }

    private static function acquire(string $name, int $waitSeconds): bool
    {
        global $wpdb;

        $result = $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, %d)', $name, max(0, $waitSeconds)));

        return $result === '1';
    }

    private static function release(string $name): void
    {
        global $wpdb;

        $wpdb->query($wpdb->prepare('SELECT RELEASE_LOCK(%s)', $name));
    }

    private static function name(string $name): string
    {
        return strlen($name) <= self::MAX_NAME_LENGTH ? $name : 'mino_' . md5($name);
    }
}
