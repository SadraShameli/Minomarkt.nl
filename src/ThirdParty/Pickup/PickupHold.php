<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Order\OrderMeta;

final class PickupHold
{
    public static function expiresAt(\WC_Order $order, int $legacyMinutes): ?\DateTimeImmutable
    {
        $stored = $order->get_meta(OrderMeta::PICKUP_HOLD_UNTIL->value);
        if (is_string($stored) && $stored !== '') {
            $date = \DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $stored, new \DateTimeZone('UTC'));

            return $date !== false && $date->format('Y-m-d H:i:s') === $stored ? $date : null;
        }
        $created = $order->get_date_created();

        return $created !== null ? \DateTimeImmutable::createFromInterface($created)->setTimezone(new \DateTimeZone('UTC'))->modify('+' . $legacyMinutes . ' minutes') : null;
    }

    public static function active(\WC_Order $order, \DateTimeImmutable $now, int $legacyMinutes): bool
    {
        $expires = self::expiresAt($order, $legacyMinutes);

        return $expires !== null && $expires > $now;
    }

    public static function renewedUntil(\DateTimeImmutable $now, int $minutes): string
    {
        return $now->setTimezone(new \DateTimeZone('UTC'))->modify('+' . $minutes . ' minutes')->format('Y-m-d H:i:s');
    }
}
