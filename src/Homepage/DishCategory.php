<?php

declare(strict_types=1);

namespace App\Homepage;

enum DishCategory: string
{
    case Favourites = 'favorieten';
    case Pizza = 'pizza';
    case Kapsalon = 'kapsalon';
    case Platters = 'schotels';
    case Wraps = 'wraps';
    case Burgers = 'burgers';
    case TurkishPizza = 'turkse-pizza';
    case Kumpir = 'kumpir';
    case Calzone = 'calzone';
    case Salads = 'salades';

    public function label(): string
    {
        return match ($this) {
            self::Favourites => __('Favorieten', 'minomarkt'),
            self::Pizza => __('Pizza', 'minomarkt'),
            self::Kapsalon => __('Kapsalon', 'minomarkt'),
            self::Platters => __('Schotels', 'minomarkt'),
            self::Wraps => __('Döner en wraps', 'minomarkt'),
            self::Burgers => __('Burgers', 'minomarkt'),
            self::TurkishPizza => __('Turkse pizza', 'minomarkt'),
            self::Kumpir => __('Kumpir', 'minomarkt'),
            self::Calzone => __('Calzone', 'minomarkt'),
            self::Salads => __('Salades', 'minomarkt'),
        };
    }

    /**
     * @return list<string>
     */
    public function termSlugs(): array
    {
        return match ($this) {
            self::Favourites => [],
            self::Pizza => ['speciale-pizza-s', 'klassieke-pizza-s', 'vegetarische-pizza-s', 'kip-pizza-s', 'vlees-pizza-s', 'barbecue-pizza-s', 'tonijn-pizza-s'],
            self::Kapsalon => ['kapsalon'],
            self::Platters => ['schotels'],
            self::Wraps => ['wraps-en-broodjes'],
            self::Burgers => ['burgers-en-snacks'],
            self::TurkishPizza => ['turkse-pizza-s'],
            self::Kumpir => ['kumpir'],
            self::Calzone => ['calzone'],
            self::Salads => ['salades'],
        };
    }
}
