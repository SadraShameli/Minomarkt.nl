<?php

declare(strict_types=1);

namespace App\Product;

use App\Helpers\HtmlText;

enum DishKind
{
    case Ayran;
    case Baklava;
    case Burger;
    case Cola;
    case Dish;
    case Drink;
    case Fries;
    case Kapsalon;
    case LoadedFries;
    case Nuggets;
    case Pizza;
    case Platter;
    case Salad;
    case Sandwich;
    case TurkishPizza;
    case Wings;
    case Wrap;

    private const string PIECES = '/-(\d+)-st$/';

    private const string TOLD_PIECES = '/^(\d+)\s/';

    public static function ofProduct(\WC_Product $product): ?self
    {
        $categories = get_the_terms($product->get_id(), ProductTaxonomy::Category->value);
        if (!is_array($categories)) {
            return null;
        }

        $known = array_values(array_filter(array_map(DishCategories::kindOf(...), array_column($categories, 'slug'))));
        foreach ($known as $category) {
            $kind = self::inCategory($category, $product->get_slug());
            if ($kind !== null) {
                return $kind;
            }
        }

        return $known === [] && $categories !== [] ? self::Dish : null;
    }

    public static function piecesOf(\WC_Product $product): int
    {
        $isCounted = preg_match(self::PIECES, $product->get_slug(), $match) === 1
            || (self::ofProduct($product) === self::Nuggets && preg_match(self::TOLD_PIECES, HtmlText::plain($product->get_short_description()), $match) === 1);

        return $isCounted ? max(1, (int) $match[1]) : 1;
    }

    public function drawing(): string
    {
        return match ($this) {
            self::Ayran => 'dishes/ayran',
            self::Baklava => 'dishes/baklava',
            self::Burger => 'drawings/burger',
            self::Cola, self::Drink => 'dishes/can',
            self::Fries, self::LoadedFries => 'dishes/fries',
            self::Kapsalon => 'dishes/kapsalon',
            self::Nuggets => 'dishes/nuggets',
            self::Pizza => 'dishes/pizza',
            self::Dish, self::Platter => 'dishes/platter',
            self::Salad => 'dishes/salad',
            self::Sandwich, self::Wrap => 'dishes/wrap',
            self::TurkishPizza => 'dishes/turkish-pizza',
            self::Wings => 'dishes/wings',
        };
    }

    public function motion(): string
    {
        return match ($this) {
            self::Pizza, self::TurkishPizza => 'round-dish',
            default => 'served-dish',
        };
    }

    public function label(int $count): string
    {
        return match ($this) {
            self::Ayran => sprintf(__('%d ayran', 'minomarkt'), $count),
            self::Baklava => sprintf(_n('%d portie baklava', '%d porties baklava', $count, 'minomarkt'), $count),
            self::Burger => sprintf(_n('%d burger', '%d burgers', $count, 'minomarkt'), $count),
            self::Cola => sprintf(__('%d cola', 'minomarkt'), $count),
            self::Dish => sprintf(_n('%d gerecht', '%d gerechten', $count, 'minomarkt'), $count),
            self::Drink => sprintf(_n('%d drank', '%d dranken', $count, 'minomarkt'), $count),
            self::Fries => sprintf(__('%d patat', 'minomarkt'), $count),
            self::Kapsalon => sprintf(_n('%d kapsalon', '%d kapsalons', $count, 'minomarkt'), $count),
            self::LoadedFries => sprintf(__('%d patat oorlog', 'minomarkt'), $count),
            self::Nuggets => $count === 1 ? __('kipnuggets', 'minomarkt') : sprintf(__('%d kipnuggets', 'minomarkt'), $count),
            self::Pizza => sprintf(_n('%d pizza', '%d pizza’s', $count, 'minomarkt'), $count),
            self::Platter => sprintf(_n('%d schotel', '%d schotels', $count, 'minomarkt'), $count),
            self::Salad => sprintf(_n('%d salade', '%d salades', $count, 'minomarkt'), $count),
            self::Sandwich => sprintf(_n('%d wrap of broodje', '%d wraps of broodjes', $count, 'minomarkt'), $count),
            self::TurkishPizza => sprintf(_n('%d Turkse pizza', '%d Turkse pizza’s', $count, 'minomarkt'), $count),
            self::Wings => sprintf(__('%d wings', 'minomarkt'), $count),
            self::Wrap => sprintf(_n('%d wrap', '%d wraps', $count, 'minomarkt'), $count),
        };
    }

    private static function inCategory(CategoryKind $category, string $slug): ?self
    {
        return match ($category) {
            CategoryKind::TurkishPizza => self::TurkishPizza,
            CategoryKind::Pizza => self::Pizza,
            CategoryKind::Kapsalon => str_starts_with($slug, 'kapsalon') ? self::Kapsalon : null,
            CategoryKind::Platters => str_contains($slug, 'schotel') ? self::Platter : null,
            CategoryKind::Salads => self::Salad,
            CategoryKind::Wraps => str_starts_with($slug, 'wrap') ? self::Wrap : self::Sandwich,
            CategoryKind::Desserts => str_contains($slug, 'baklava') ? self::Baklava : null,
            CategoryKind::Burgers => self::snack($slug),
            CategoryKind::Drinks => self::drink($slug),
            CategoryKind::Calzone, CategoryKind::Kumpir => null,
        };
    }

    private static function snack(string $slug): ?self
    {
        return match (true) {
            str_starts_with($slug, 'patat-oorlog') => self::LoadedFries,
            str_starts_with($slug, 'patat') => self::Fries,
            str_contains($slug, 'wings') => self::Wings,
            str_contains($slug, 'nuggets') => self::Nuggets,
            str_contains($slug, 'burger') => self::Burger,
            default => null,
        };
    }

    private static function drink(string $slug): self
    {
        return match (true) {
            str_contains($slug, 'ayran') => self::Ayran,
            str_starts_with($slug, 'coca-cola') => self::Cola,
            default => self::Drink,
        };
    }
}
