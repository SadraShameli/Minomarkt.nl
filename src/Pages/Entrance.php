<?php

declare(strict_types=1);

namespace App\Pages;

enum Entrance: string
{
    case Card = 'card';
    case Heading = 'heading';
    case Lead = 'lead';
    case Pop = 'pop';
    case Rise = 'rise';
    case Title = 'title';

    public function step(): int
    {
        return match ($this) {
            self::Card => 110,
            self::Heading, self::Lead => 40,
            self::Pop => 90,
            self::Rise, self::Title => 80,
        };
    }
}
