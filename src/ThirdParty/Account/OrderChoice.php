<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Order\OrderStatus;

enum OrderChoice: string
{
    case Active = 'lopend';
    case PickedUp = 'opgehaald';
    case Cancelled = 'geannuleerd';

    public function label(): string
    {
        return match ($this) {
            self::Active => __('Lopend', 'minomarkt'),
            self::PickedUp => __('Opgehaald', 'minomarkt'),
            self::Cancelled => __('Geannuleerd', 'minomarkt'),
        };
    }

    /**
     * @return list<string>
     */
    public function statuses(): array
    {
        return match ($this) {
            self::Active => OrderStatus::activeValues(),
            self::PickedUp => [OrderStatus::PICKED_UP->value],
            self::Cancelled => [OrderStatus::CANCELLED->value],
        };
    }

    /**
     * @return array<string, string>
     */
    public static function labels(): array
    {
        return array_combine(
            array_column(self::cases(), 'value'),
            array_map(static fn (self $choice): string => $choice->label(), self::cases()),
        );
    }
}
