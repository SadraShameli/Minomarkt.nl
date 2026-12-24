<?php

declare(strict_types=1);

namespace App\Order;

enum OrderStatus: string
{
    case RECEIVED = 'processing';

    case PREPARING = 'preparing';

    case READY_PICKUP = 'ready-pickup';

    case PICKED_UP = 'picked-up';

    case COMPLETED = 'completed';

    case NO_SHOW = 'no-show';

    case CANCELLED = 'cancelled';

    /**
     * @return lowercase-string&non-falsy-string
     */
    public function wcKey(): string
    {
        return 'wc-' . $this->value;
    }

    public function isFinal(): bool
    {
        return match ($this) {
            self::PICKED_UP, self::COMPLETED, self::CANCELLED => true,
            self::RECEIVED, self::PREPARING, self::READY_PICKUP, self::NO_SHOW => false,
        };
    }

    /**
     * @return list<string>
     */
    public static function handedOverValues(): array
    {
        return [self::PICKED_UP->value, self::COMPLETED->value];
    }

    /**
     * @return list<string>
     */
    public static function activeValues(): array
    {
        return [self::RECEIVED->value, self::PREPARING->value, self::READY_PICKUP->value];
    }

    /**
     * @return list<string>
     */
    public static function paidValues(): array
    {
        return [
            self::RECEIVED->value,
            self::PREPARING->value,
            self::READY_PICKUP->value,
            ...self::handedOverValues(),
            self::NO_SHOW->value,
        ];
    }

    /**
     * @return list<string>
     */
    public static function reportableValues(): array
    {
        return [
            self::RECEIVED->value,
            self::PREPARING->value,
            self::READY_PICKUP->value,
            ...self::handedOverValues(),
            self::NO_SHOW->value,
            self::CANCELLED->value,
        ];
    }

    /**
     * @return list<string>
     */
    public static function stillOpenValues(): array
    {
        return [self::RECEIVED->value, self::PREPARING->value];
    }
}
