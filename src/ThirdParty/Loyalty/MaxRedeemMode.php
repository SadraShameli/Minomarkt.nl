<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum MaxRedeemMode: string
{
    case None = 'none';
    case Percent = 'percent';
    case Fixed = 'fixed';

    public static function fromValue(string $value): self
    {
        return self::tryFrom($value) ?? self::None;
    }

    public function cap(float $configuredValue, float $subtotalInclTax): ?float
    {
        return match ($this) {
            self::None => null,
            self::Fixed => $configuredValue,
            self::Percent => max(0.0, $subtotalInclTax) * ($configuredValue / 100),
        };
    }
}
