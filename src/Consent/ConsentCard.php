<?php

declare(strict_types=1);

namespace App\Consent;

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
            self::Functional => ConsentKind::Functional->label(),
            self::Statistics => ConsentKind::Statistics->label(),
            self::Marketing => ConsentKind::Marketing->label(),
        };
    }

    public function explanation(): string
    {
        return match ($this) {
            self::Start => __('Statistieken staan aan tot je weigert, marketing start pas na je ja. Wijzigen kan altijd.', 'minomarkt'),
            self::Functional => ConsentKind::Functional->explanation(),
            self::Statistics => ConsentKind::Statistics->explanation(),
            self::Marketing => ConsentKind::Marketing->explanation(),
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
