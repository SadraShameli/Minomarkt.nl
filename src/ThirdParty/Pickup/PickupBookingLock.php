<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;

final class PickupBookingLock
{
    /**
     * @template T
     * @param \Closure(): T $work
     * @param \Closure(): T $busy
     * @return T
     */
    public static function forOrder(int $orderId, \Closure $work, \Closure $busy): mixed
    {
        return DatabaseLock::run(DatabaseLockScope::PickupSlot, 'order:' . $orderId, $work, $busy);
    }

    /**
     * @template T
     * @param \Closure(): T $work
     * @param \Closure(): T $busy
     * @return T
     */
    public static function forDay(\DateTimeImmutable $day, \Closure $work, \Closure $busy): mixed
    {
        return DatabaseLock::run(DatabaseLockScope::PickupSlot, $day->setTimezone(wp_timezone())->format('Y-m-d'), $work, $busy);
    }

    /**
     * @template T
     * @param \Closure(): T $work
     * @param \Closure(): T $busy
     * @return T
     */
    public static function forSlot(\DateTimeImmutable $start, \Closure $work, \Closure $busy): mixed
    {
        return self::forDay($start, static fn () => DatabaseLock::run(
            DatabaseLockScope::PickupSlot,
            $start->setTimezone(wp_timezone())->format('Y-m-d H:i:s'),
            $work,
            $busy,
        ), $busy);
    }
}
