<?php

declare(strict_types=1);

namespace App\Product;

use App\Pages\SearchDrawing;

enum CategoryKind: string
{
    case Pizza = 'pizza';
    case Calzone = 'calzone';
    case Kumpir = 'kumpir';
    case TurkishPizza = 'turkish_pizza';
    case Wraps = 'wraps';
    case Kapsalon = 'kapsalon';
    case Platters = 'platters';
    case Burgers = 'burgers';
    case Salads = 'salads';
    case Drinks = 'drinks';
    case Desserts = 'desserts';

    public function label(): string
    {
        return match ($this) {
            self::Pizza => 'Pizza',
            self::Calzone => 'Calzone',
            self::Kumpir => 'Kumpir',
            self::TurkishPizza => 'Turkse pizza',
            self::Wraps => 'Wraps en broodjes',
            self::Kapsalon => 'Kapsalon',
            self::Platters => 'Schotels',
            self::Burgers => 'Burgers en snacks',
            self::Salads => 'Salades',
            self::Drinks => 'Dranken',
            self::Desserts => 'Nagerechten',
        };
    }

    /**
     * @return list<self>
     */
    public function companions(): array
    {
        return match ($this) {
            self::Drinks => [],
            self::Desserts => [self::Drinks],
            self::Salads => [self::Drinks, self::Desserts],
            default => [self::Drinks, self::Salads, self::Desserts],
        };
    }

    /**
     * @return non-empty-list<SearchDrawing>
     */
    public function drawings(): array
    {
        return match ($this) {
            self::Pizza => [SearchDrawing::Pizza],
            self::Calzone => [SearchDrawing::Calzone],
            self::Kumpir => [SearchDrawing::Kumpir],
            self::TurkishPizza => [SearchDrawing::TurkishPizza],
            self::Wraps => [SearchDrawing::Wrap],
            self::Kapsalon => [SearchDrawing::Kapsalon],
            self::Platters => [SearchDrawing::Platter],
            self::Burgers => [SearchDrawing::Burger],
            self::Salads => [SearchDrawing::Salad],
            self::Drinks => [SearchDrawing::Can, SearchDrawing::Ayran],
            self::Desserts => [SearchDrawing::Baklava],
        };
    }
}
