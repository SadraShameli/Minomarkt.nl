<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

enum TaxClass: string
{
    case Standard = '';
    case Food = 'food-9';

    public function className(): string
    {
        return match ($this) {
            self::Standard => 'Standaard',
            self::Food => 'Food 9%',
        };
    }

    public function rate(): float
    {
        return match ($this) {
            self::Standard => 21.0,
            self::Food => 9.0,
        };
    }

    public function rateName(): string
    {
        return match ($this) {
            self::Standard => 'BTW 21%',
            self::Food => 'BTW 9%',
        };
    }
}
