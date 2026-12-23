<?php

declare(strict_types=1);

namespace App\ThirdParty\Complianz;

enum ConsentCard: string
{
    case Start = 'start';
    case Functional = 'functional';
    case Statistics = 'statistics';
    case Marketing = 'marketing';

    public function title(): string
    {
        return match ($this) {
            self::Start => __('Wij gebruiken cookies', 'minomarkt'),
            self::Functional => __('Functioneel', 'minomarkt'),
            self::Statistics => __('Statistieken', 'minomarkt'),
            self::Marketing => __('Marketing', 'minomarkt'),
        };
    }

    public function explanation(): string
    {
        return match ($this) {
            self::Start => __('Statistieken staan aan tot je weigert, marketing staat uit. Wijzigen kan altijd.', 'minomarkt'),
            self::Functional => __('Nodig om de site te laten werken, zoals je winkelmandje.', 'minomarkt'),
            self::Statistics => __('Google Analytics telt bezoekers tot je weigert. Zo zien wij wat goed werkt.', 'minomarkt'),
            self::Marketing => __('Maakt een profiel van je voor reclame, ook op andere sites.', 'minomarkt'),
        };
    }

    public function drawing(): string
    {
        return match ($this) {
            self::Start => 'drawings/cookie',
            self::Functional => 'drawings/basket',
            self::Statistics => 'drawings/cookie-stacks',
            self::Marketing => 'drawings/megaphone',
        };
    }
}
