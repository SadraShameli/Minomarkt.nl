<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\Order;
use App\Order\OrderStatus;

enum OpenGroup
{
    case LatePreparation;

    case LatePickup;

    case Today;

    case Later;

    case Unscheduled;

    case Earlier;

    public function label(): string
    {
        return match ($this) {
            self::LatePreparation => Icon::Warning->label(__('Afhaaltijd verstreken · nog niet klaar', 'minomarkt')),
            self::LatePickup => Icon::Warning->label(__('Afhaaltijd verstreken · klaar en wacht op klant', 'minomarkt')),
            self::Today => __('Vandaag', 'minomarkt'),
            self::Later => __('Na vandaag', 'minomarkt'),
            self::Unscheduled => __('Zonder afhaaltijd', 'minomarkt'),
            self::Earlier => __('Eerder blijven staan', 'minomarkt'),
        };
    }

    public static function of(Order $order, \DateTimeImmutable $now): self
    {
        $start = $order->slotStart();
        if ($start === null) {
            return self::Unscheduled;
        }

        $pickupDay = $start->format('Y-m-d');
        $today = $now->format('Y-m-d');
        $end = $order->slotEnd();
        if ($pickupDay < $today && ($end === null || $end < $now)) {
            return self::Earlier;
        }
        if ($end !== null ? $end < $now : $pickupDay < $today) {
            return $order->orderStatus() === OrderStatus::READY_PICKUP ? self::LatePickup : self::LatePreparation;
        }

        return $pickupDay > $today ? self::Later : self::Today;
    }
}
