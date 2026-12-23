<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Pages\SearchDrawing;

enum CatalogueBag: string
{
    case Calzone = 'calzone';
    case Kumpir = 'kumpir';
    case TurkishPizza = 'turkse-pizza-s';
    case Wraps = 'wraps-en-broodjes';
    case Kapsalon = 'kapsalon';
    case Platters = 'schotels';
    case Burgers = 'burgers-en-snacks';
    case Salads = 'salades';
    case Drinks = 'drinken';
    case Desserts = 'nagerechten';
    case Pizzas = 'pizza-s';
    case Everything = '';

    public static function of(CatalogueSelection $selection): self
    {
        $categories = $selection->isFixed() ? [] : $selection->categories;
        $pizzas = array_keys(CatalogueCategory::pizzaKinds());

        return match (true) {
            $categories === [] => self::Everything,
            array_diff($categories, $pizzas) === [] => self::Pizzas,
            count($categories) === 1 => self::tryFrom($categories[0]) ?? self::Everything,
            default => self::Everything,
        };
    }

    /**
     * @return list<SearchDrawing>
     */
    public function dishes(): array
    {
        return match ($this) {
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
            self::Pizzas => [SearchDrawing::Pizza],
            self::Everything => [SearchDrawing::Wrap, SearchDrawing::Pizza, SearchDrawing::Burger],
        };
    }
}
