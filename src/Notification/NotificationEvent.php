<?php

declare(strict_types=1);

namespace App\Notification;

enum NotificationEvent: string
{
    case ORDER_CREATED = 'order.created';

    case ORDER_PREPARING = 'order.preparing';

    case ORDER_READY = 'order.ready';

    case ORDER_CANCELLED = 'order.cancelled';

    case ORDER_PICKED_UP = 'order.picked_up';

    public function label(): string
    {
        return match ($this) {
            self::ORDER_CREATED => __('Nieuwe bestelling', 'minomarkt'),
            self::ORDER_PREPARING => __('Bestelling in voorbereiding', 'minomarkt'),
            self::ORDER_READY => __('Bestelling klaar voor afhalen', 'minomarkt'),
            self::ORDER_CANCELLED => __('Bestelling geannuleerd', 'minomarkt'),
            self::ORDER_PICKED_UP => __('Bestelling opgehaald', 'minomarkt'),
        };
    }

    /**
     * @return list<string>
     */
    public static function allValues(): array
    {
        return array_map(static fn (self $case): string => $case->value, self::cases());
    }

    /**
     * @return array<string, string>
     */
    public static function labels(): array
    {
        $out = [];
        foreach (self::cases() as $case) {
            $out[$case->value] = $case->label();
        }

        return $out;
    }
}
