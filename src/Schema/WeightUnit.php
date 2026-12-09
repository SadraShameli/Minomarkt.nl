<?php

declare(strict_types=1);

namespace App\Schema;

enum WeightUnit: string
{
    case KG = 'kg';

    case G = 'g';

    case LBS = 'lbs';

    case OZ = 'oz';

    public function code(): string
    {
        return match ($this) {
            self::KG => 'KGM',
            self::G => 'GRM',
            self::LBS => 'LBR',
            self::OZ => 'ONZ',
        };
    }
}
