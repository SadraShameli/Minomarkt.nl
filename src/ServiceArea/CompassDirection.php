<?php

declare(strict_types=1);

namespace App\ServiceArea;

enum CompassDirection: int
{
    case North = 0;
    case NorthEast = 1;
    case East = 2;
    case SouthEast = 3;
    case South = 4;
    case SouthWest = 5;
    case West = 6;
    case NorthWest = 7;

    private const float SECTOR_DEGREES = 45.0;

    public static function fromBearing(float $degrees): self
    {
        $normalized = fmod(fmod($degrees, 360.0) + 360.0, 360.0);

        return self::from(((int) round($normalized / self::SECTOR_DEGREES)) % 8);
    }

    public function label(): string
    {
        return match ($this) {
            self::North => __('noorden', 'minomarkt'),
            self::NorthEast => __('noordoosten', 'minomarkt'),
            self::East => __('oosten', 'minomarkt'),
            self::SouthEast => __('zuidoosten', 'minomarkt'),
            self::South => __('zuiden', 'minomarkt'),
            self::SouthWest => __('zuidwesten', 'minomarkt'),
            self::West => __('westen', 'minomarkt'),
            self::NorthWest => __('noordwesten', 'minomarkt'),
        };
    }
}
