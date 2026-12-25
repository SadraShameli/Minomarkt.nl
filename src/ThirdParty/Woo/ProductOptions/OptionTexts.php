<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionTexts
{
    public static function choose(): string
    {
        return __('Maak nog een keuze bij %s.', 'minomarkt');
    }

    public static function gone(): string
    {
        return __('Je keuze bij %s is niet meer beschikbaar. Kies iets anders.', 'minomarkt');
    }

    public static function goneOptional(): string
    {
        return __('Je keuze bij %s is niet meer beschikbaar. Kies iets anders of bestel zonder.', 'minomarkt');
    }

    public static function tooFew(int $least): string
    {
        return _n('Maak minstens %1$d keuze bij %2$s.', 'Maak minstens %1$d keuzes bij %2$s.', $least, 'minomarkt');
    }

    public static function tooMany(int $most): string
    {
        return _n('Je kunt hooguit %1$d keuze maken bij %2$s.', 'Je kunt hooguit %1$d keuzes maken bij %2$s.', $most, 'minomarkt');
    }
}
