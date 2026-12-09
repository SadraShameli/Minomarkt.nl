<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum RoundingMode: string
{
    case Floor = 'floor';
    case Round = 'round';

    public static function fromValue(string $value): self
    {
        return self::tryFrom($value) ?? self::Floor;
    }

    public function apply(float $value): int
    {
        return $this === self::Round ? (int) round($value) : (int) floor($value);
    }
}
