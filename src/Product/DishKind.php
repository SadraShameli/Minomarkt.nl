<?php

declare(strict_types=1);

namespace App\Product;

enum DishKind
{
    case Ayran;
    case Baklava;
    case Burger;
    case Cola;
    case Drink;
    case Fries;
    case Kapsalon;
    case Nuggets;
    case Pizza;
    case Platter;
    case Salad;
    case Sandwich;
    case TurkishPizza;
    case Wings;
    case Wrap;

    private const string PIECES = '/-(\d+)-st$/';

    private const string PIZZAS = '-pizza-s';

    public static function ofProduct(\WC_Product $product): ?self
    {
        $categories = get_the_terms($product->get_id(), ProductTaxonomy::Category->value);
        if (!is_array($categories)) {
            return null;
        }

        foreach ($categories as $category) {
            $kind = self::inCategory($category->slug, $product->get_slug());
            if ($kind !== null) {
                return $kind;
            }
        }

        return null;
    }

    public static function piecesOf(\WC_Product $product): int
    {
        return preg_match(self::PIECES, $product->get_slug(), $match) === 1 ? max(1, (int) $match[1]) : 1;
    }

    public function drawing(): string
    {
        return match ($this) {
            self::Ayran => 'dishes/ayran',
            self::Baklava => 'dishes/baklava',
            self::Burger => 'drawings/burger',
            self::Cola, self::Drink => 'dishes/can',
            self::Fries => 'dishes/fries',
            self::Kapsalon => 'dishes/kapsalon',
            self::Nuggets => 'dishes/nuggets',
            self::Pizza => 'dishes/pizza',
            self::Platter => 'dishes/platter',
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
            self::Baklava => sprintf(__('%d baklava', 'minomarkt'), $count),
            self::Burger => sprintf(_n('%d burger', '%d burgers', $count, 'minomarkt'), $count),
            self::Cola => sprintf(__('%d cola', 'minomarkt'), $count),
            self::Drink => sprintf(_n('%d drank', '%d dranken', $count, 'minomarkt'), $count),
            self::Fries => sprintf(__('%d patat', 'minomarkt'), $count),
            self::Kapsalon => sprintf(_n('%d kapsalon', '%d kapsalons', $count, 'minomarkt'), $count),
            self::Nuggets => $count === 1 ? __('kipnuggets', 'minomarkt') : sprintf(__('%d kipnuggets', 'minomarkt'), $count),
            self::Pizza => sprintf(_n('%d pizza', '%d pizza\'s', $count, 'minomarkt'), $count),
            self::Platter => sprintf(_n('%d schotel', '%d schotels', $count, 'minomarkt'), $count),
            self::Salad => sprintf(_n('%d salade', '%d salades', $count, 'minomarkt'), $count),
            self::Sandwich => sprintf(_n('%d broodje', '%d broodjes', $count, 'minomarkt'), $count),
            self::TurkishPizza => sprintf(_n('%d Turkse pizza', '%d Turkse pizza\'s', $count, 'minomarkt'), $count),
            self::Wings => sprintf(__('%d wings', 'minomarkt'), $count),
            self::Wrap => sprintf(_n('%d wrap', '%d wraps', $count, 'minomarkt'), $count),
        };
    }

    private static function inCategory(string $category, string $slug): ?self
    {
        return match (true) {
            $category === 'turkse-pizza-s' => self::TurkishPizza,
            str_ends_with($category, self::PIZZAS) => self::Pizza,
            $category === 'kapsalon' && str_starts_with($slug, 'kapsalon') => self::Kapsalon,
            $category === 'schotels' && str_contains($slug, 'schotel') => self::Platter,
            $category === 'salades' => self::Salad,
            $category === 'wraps-en-broodjes' => str_starts_with($slug, 'wrap') ? self::Wrap : self::Sandwich,
            $category === 'nagerechten' && str_contains($slug, 'baklava') => self::Baklava,
            $category === 'burgers-en-snacks' => self::snack($slug),
            $category === 'drinken' => self::drink($slug),
            default => null,
        };
    }

    private static function snack(string $slug): ?self
    {
        return match (true) {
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
