<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

enum CouponType: string
{
    case Fixed = 'fixed_cart';

    case Percentage = 'percent';

    public const MAX_PERCENTAGE = 100.0;

    public function label(): string
    {
        return match ($this) {
            self::Fixed => __('vast bedrag', 'minomarkt'),
            self::Percentage => __('percentage', 'minomarkt'),
        };
    }

    public function allows(float $amount): bool
    {
        return match ($this) {
            self::Fixed => $amount > 0,
            self::Percentage => $amount > 0 && $amount <= self::MAX_PERCENTAGE,
        };
    }
}
