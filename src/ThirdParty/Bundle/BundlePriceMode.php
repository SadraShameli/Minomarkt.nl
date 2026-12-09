<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

enum BundlePriceMode: string
{
    case Sum = 'sum';
    case Percent = 'percent';
    case FixedDiscount = 'fixed_discount';
    case FixedPrice = 'fixed_price';

    public static function fromValue(string $value): self
    {
        return self::tryFrom($value) ?? self::Sum;
    }

    public function apply(float $baseTotal, float $value): float
    {
        return match ($this) {
            self::Sum => $baseTotal,
            self::Percent => max(0.0, $baseTotal * (1 - ($value / 100))),
            self::FixedDiscount => max(0.0, $baseTotal - $value),
            self::FixedPrice => max(0.0, $value),
        };
    }
}
