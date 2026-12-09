<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

enum FacetPagerDirection: string
{
    case Previous = 'prev';
    case Next = 'next';

    public function icon(): string
    {
        return match ($this) {
            self::Previous => 'chevron-left',
            self::Next => 'chevron-right',
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Previous => __('Vorige pagina', 'minomarkt'),
            self::Next => __('Volgende pagina', 'minomarkt'),
        };
    }
}
