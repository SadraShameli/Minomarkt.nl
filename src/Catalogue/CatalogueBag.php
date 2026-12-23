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

    private const int MOST_DISHES = 3;

    public static function of(CatalogueSelection $selection): self
    {
        return self::ofCategories($selection->isFixed() ? [] : $selection->categories);
    }

    /**
     * @param list<string> $categories
     */
    public static function ofCategories(array $categories): self
    {
        $pizzas = array_keys(CatalogueCategory::pizzaKinds());

        return match (true) {
            $categories === [] => self::Everything,
            array_diff($categories, $pizzas) === [] => self::Pizzas,
            count($categories) === 1 => self::tryFrom($categories[0]) ?? self::Everything,
            default => self::Everything,
        };
    }

    /**
     * @return non-empty-list<SearchDrawing>
     */
    public static function dishesOf(CatalogueSelection $selection): array
    {
        $bag = self::of($selection);
        if ($bag !== self::Everything) {
            return $bag->dishes();
        }

        $drawings = array_map(
            static fn (string $slug): SearchDrawing => self::ofCategories([$slug])->drawing(),
            array_slice(CatalogueGroup::chosen($selection)?->slugs() ?? [], 0, self::MOST_DISHES),
        );

        return $drawings === [] ? $bag->dishes() : $drawings;
    }

    public static function drawingOf(CatalogueSelection $selection): SearchDrawing
    {
        return CatalogueGroup::chosen($selection) !== null ? self::dishesOf($selection)[0] : self::of($selection)->drawing();
    }

    public function drawing(): SearchDrawing
    {
        return $this === self::Everything ? SearchDrawing::Bag : $this->dishes()[0];
    }

    /**
     * @return non-empty-list<SearchDrawing>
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
