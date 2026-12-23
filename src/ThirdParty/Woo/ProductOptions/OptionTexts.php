<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionTexts
{
    public static function choose(): string
    {
        return __('Maak een keuze voor: %s', 'minomarkt');
    }

    public static function tooFew(int $least): string
    {
        return _n('Kies minimaal %1$d optie voor: %2$s', 'Kies minimaal %1$d opties voor: %2$s', $least, 'minomarkt');
    }

    public static function tooMany(int $most): string
    {
        return _n('Kies maximaal %1$d optie voor: %2$s', 'Kies maximaal %1$d opties voor: %2$s', $most, 'minomarkt');
    }
}
