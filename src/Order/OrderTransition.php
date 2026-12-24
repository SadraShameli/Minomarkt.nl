<?php

declare(strict_types=1);

namespace App\Order;

enum OrderTransition: string
{
    case Prepare = 'prepare';

    case Ready = 'ready';

    case Pickup = 'pickup';

    case Cancel = 'cancel';

    case NoShow = 'noshow';

    public function targetStatus(): OrderStatus
    {
        return match ($this) {
            self::Prepare => OrderStatus::PREPARING,
            self::Ready => OrderStatus::READY_PICKUP,
            self::Pickup => OrderStatus::PICKED_UP,
            self::Cancel => OrderStatus::CANCELLED,
            self::NoShow => OrderStatus::NO_SHOW,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Prepare => __('Voorbereiden', 'minomarkt'),
            self::Ready => __('Klaar voor afhalen', 'minomarkt'),
            self::Pickup => __('Opgehaald', 'minomarkt'),
            self::Cancel => __('Annuleren', 'minomarkt'),
            self::NoShow => __('Niet opgehaald', 'minomarkt'),
        };
    }

    /**
     * @return list<self>
     */
    public static function availableFrom(?OrderStatus $status): array
    {
        return match ($status) {
            OrderStatus::RECEIVED => [self::Prepare, self::Cancel],
            OrderStatus::PREPARING => [self::Ready, self::Cancel],
            OrderStatus::READY_PICKUP => [self::Pickup, self::NoShow, self::Cancel],
            OrderStatus::NO_SHOW => [self::Pickup, self::Cancel],
            OrderStatus::PICKED_UP, OrderStatus::COMPLETED, OrderStatus::CANCELLED, null => [],
        };
    }

    public function isAllowedFrom(?OrderStatus $status): bool
    {
        return in_array($this, self::availableFrom($status), true);
    }

    public static function nextStepFrom(?OrderStatus $status): ?self
    {
        foreach (self::availableFrom($status) as $transition) {
            if (in_array($transition, [self::Prepare, self::Ready, self::Pickup], true)) {
                return $transition;
            }
        }

        return null;
    }
}
