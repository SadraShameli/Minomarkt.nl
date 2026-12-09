<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

enum PreorderCartIssue: string
{
    case ConflictingDates = 'conflicting-dates';

    public function message(): string
    {
        return match ($this) {
            self::ConflictingDates => __('Je winkelmandje bevat voorbestellingen voor verschillende afhaaldagen. Plaats per afhaaldag een aparte bestelling.', 'minomarkt'),
        };
    }
}
