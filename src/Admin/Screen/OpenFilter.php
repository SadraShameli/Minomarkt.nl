<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\Order;

enum OpenFilter: string
{
    case All = 'all';
    case Now = 'now';
    case LaterToday = 'later';
    case Future = 'future';
    case Unscheduled = 'unscheduled';
    case Earlier = 'earlier';

    public function label(): string
    {
        return match ($this) {
            self::All => __('Alles', 'minomarkt'),
            self::Now => __('Nu', 'minomarkt'),
            self::LaterToday => __('Later vandaag', 'minomarkt'),
            self::Future => __('Toekomstig', 'minomarkt'),
            self::Unscheduled => __('Zonder tijd', 'minomarkt'),
            self::Earlier => __('Eerder', 'minomarkt'),
        };
    }

    public function includes(Order $order, \DateTimeImmutable $now): bool
    {
        $group = OpenGroup::of($order, $now);
        $start = $order->slotStart();
        $soon = $start !== null && $start < $now->modify('+2 hours');

        return match ($this) {
            self::All => true,
            self::Now => in_array($group, [OpenGroup::LatePreparation, OpenGroup::LatePickup], true) || ($group === OpenGroup::Today && $soon),
            self::LaterToday => $group === OpenGroup::Today && !$soon,
            self::Future => $group === OpenGroup::Later,
            self::Unscheduled => $group === OpenGroup::Unscheduled,
            self::Earlier => $group === OpenGroup::Earlier,
        };
    }
}
