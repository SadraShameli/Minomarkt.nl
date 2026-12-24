<?php

declare(strict_types=1);

namespace App\Homepage;

enum DishOpening: string
{
    case Wheel = 'wheel';
    case Slider = 'slider';

    public const string FIELD = 'homepage_opening';

    public static function fromField(string $value): self
    {
        return self::tryFrom($value) ?? self::Wheel;
    }

    /**
     * @return array<string, string>
     */
    public static function choices(): array
    {
        return array_column(array_map(static fn (self $opening): array => [$opening->value, $opening->label()], self::cases()), 1, 0);
    }

    public function template(): string
    {
        return match ($this) {
            self::Wheel => 'home/wheel.twig',
            self::Slider => 'home/dishes.twig',
        };
    }

    private function label(): string
    {
        return match ($this) {
            self::Wheel => __('Verticaal: gerechten draaien van onder naar boven', 'minomarkt'),
            self::Slider => __('Horizontaal: gerechten schuiven naar opzij', 'minomarkt'),
        };
    }
}
