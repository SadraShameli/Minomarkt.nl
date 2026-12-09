<?php

declare(strict_types=1);

namespace App\Product;

enum DepositClass: string
{
    case None = 'none';
    case Small = 'small';
    case Large = 'large';

    public function amount(): float
    {
        return match ($this) {
            self::None => 0.0,
            self::Small => 0.15,
            self::Large => 0.25,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::None => __('Geen statiegeld', 'minomarkt'),
            self::Small => sprintf(__('€ %s: blikje of plastic fles t/m 1 liter', 'minomarkt'), number_format_i18n($this->amount(), 2)),
            self::Large => sprintf(__('€ %s: plastic fles groter dan 1 liter', 'minomarkt'), number_format_i18n($this->amount(), 2)),
        };
    }
}
