<?php

declare(strict_types=1);

namespace App\Product;

enum DepositMode: string
{
    case Off = 'off';
    case IncludedInPrice = 'included';
    case Separate = 'separate';

    public function label(): string
    {
        return match ($this) {
            self::Off => __('Uit', 'minomarkt'),
            self::IncludedInPrice => __('Inbegrepen in de prijs', 'minomarkt'),
            self::Separate => __('Apart op de bon', 'minomarkt'),
        };
    }

    public function isSelectable(): bool
    {
        return $this !== self::Separate;
    }

    /**
     * @return array<string, string>
     */
    public static function selectableLabels(): array
    {
        $labels = [];
        foreach (self::cases() as $mode) {
            if ($mode->isSelectable()) {
                $labels[$mode->value] = $mode->label();
            }
        }

        return $labels;
    }
}
