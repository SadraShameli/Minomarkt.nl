<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\Order;
use App\Order\OrderStatus;

enum TodayTab: string
{
    case Upcoming = 'up';

    case Done = 'done';

    case All = 'all';

    public function label(): string
    {
        return match ($this) {
            self::Upcoming => __('Openstaand', 'minomarkt'),
            self::Done => __('Afgerond', 'minomarkt'),
            self::All => __('Alles', 'minomarkt'),
        };
    }

    public function includes(Order $order): bool
    {
        $active = in_array($order->status(), OrderStatus::activeValues(), true);

        return match ($this) {
            self::Upcoming => $active,
            self::Done => !$active,
            self::All => true,
        };
    }

    public static function fromArgument(string $argument): self
    {
        return self::tryFrom(strtolower(trim($argument))) ?? self::Upcoming;
    }
}
