<?php

declare(strict_types=1);

namespace App\ServiceArea;

enum BrandName: string
{
    case MinoMarktGrill = 'Mino Markt & Grill';
    case MinoMarkt = 'Mino Markt';
    case Minomarkt = 'Minomarkt';
    case MinoMarket = 'Mino Market';
    case MinoMarktDeMare = 'Mino Markt De Mare';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $name): string => $name->value, self::cases());
    }
}
