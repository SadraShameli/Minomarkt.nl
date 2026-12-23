<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Order\OrderQuery;
use App\Order\OrderStatus;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

enum OrderChoice: string
{
    case Active = 'lopend';
    case PickedUp = 'opgehaald';
    case NoShow = 'niet-opgehaald';
    case Cancelled = 'geannuleerd';

    public function label(): string
    {
        return match ($this) {
            self::Active => __('Lopend', 'minomarkt'),
            self::PickedUp => __('Opgehaald', 'minomarkt'),
            self::NoShow => __('Niet opgehaald', 'minomarkt'),
            self::Cancelled => __('Geannuleerd', 'minomarkt'),
        };
    }

    /**
     * @return list<string>
     */
    public function statuses(): array
    {
        return match ($this) {
            self::Active => [...OrderStatus::activeValues(), ...OrderQuery::unpaidStatuses()],
            self::PickedUp => [OrderStatus::PICKED_UP->value, WcOrderStatus::COMPLETED],
            self::NoShow => [OrderStatus::NO_SHOW->value],
            self::Cancelled => [OrderStatus::CANCELLED->value, WcOrderStatus::REFUNDED, WcOrderStatus::FAILED],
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
