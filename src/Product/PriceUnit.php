<?php

declare(strict_types=1);

namespace App\Product;

enum PriceUnit: string
{
    case Piece = 'piece';
    case Kilo = 'kilo';

    private const string KILO_IN_NAME = 'per kilo';

    public static function ofDish(string $name): self
    {
        return stripos($name, self::KILO_IN_NAME) !== false ? self::Kilo : self::Piece;
    }

    public function label(): string
    {
        return match ($this) {
            self::Piece => __('per stuk', 'minomarkt'),
            self::Kilo => __('per kilo', 'minomarkt'),
        };
    }
}
