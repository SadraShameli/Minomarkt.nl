<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Cache\CacheGroup;
use App\Core\Cache\StampedCache;
use App\Core\Content\PostStatus;
use App\Product\CategoryKind;
use App\Product\DishCategories;
use App\Product\DishKind;
use App\Product\ProductTaxonomy;

enum SearchDrawing: string
{
    case Bag = 'drawings/order-bag';
    case Baklava = 'dishes/baklava';
    case Burger = 'drawings/burger';
    case Calzone = 'dishes/calzone';
    case Can = 'dishes/can';
    case Ayran = 'dishes/ayran';
    case EmptyPlate = 'dishes/empty-plate';
    case Fries = 'dishes/fries';
    case Kapsalon = 'dishes/kapsalon';
    case Kumpir = 'dishes/kumpir';
    case NoDish = 'drawings/bag';
    case Nuggets = 'dishes/nuggets';
    case Pizza = 'dishes/pizza';
    case Platter = 'dishes/platter';
    case Salad = 'dishes/salad';
    case TurkishPizza = 'dishes/turkish-pizza';
    case Wings = 'dishes/wings';
    case Wrap = 'dishes/wrap';

    private const int MOST_COUNTED = 8;

    public static function ofProduct(\WC_Product $product): self
    {
        $categories = get_the_terms($product->get_id(), ProductTaxonomy::Category->value);
        $kinds = array_map(DishCategories::kindOf(...), is_array($categories) ? array_column($categories, 'slug') : []);

        return match (true) {
            in_array(CategoryKind::Calzone, $kinds, true) => self::Calzone,
            in_array(CategoryKind::Kumpir, $kinds, true) => self::Kumpir,
            default => self::tryFrom(DishKind::ofProduct($product)?->drawing() ?? '') ?? self::Platter,
        };
    }

    /**
     * @param list<\WP_Post> $dishes
     */
    public static function mostFound(array $dishes): self
    {
        $counts = [];
        foreach (array_slice($dishes, 0, self::MOST_COUNTED) as $dish) {
            $product = wc_get_product($dish->ID);
            if ($product instanceof \WC_Product) {
                $drawing = self::ofProduct($product)->value;
                $counts[$drawing] = ($counts[$drawing] ?? 0) + 1;
            }
        }
        arsort($counts);

        return self::tryFrom((string) array_key_first($counts)) ?? self::NoDish;
    }

    /**
     * @return array<int, string>
     */
    public static function perProduct(): array
    {
        $key = implode('|', ['drawings', wp_cache_get_last_changed('posts'), wp_cache_get_last_changed('terms')]);

        return StampedCache::open(CacheGroup::SearchField, HOUR_IN_SECONDS)->remember($key, self::readPerProduct(...));
    }

    /**
     * @return array<int, string>
     */
    private static function readPerProduct(): array
    {
        $products = wc_get_products(['limit' => -1, 'status' => PostStatus::Publish->value, 'visibility' => 'search']);
        $drawings = [];
        foreach (is_array($products) ? $products : [] as $product) {
            $drawings[$product->get_id()] = self::ofProduct($product)->value;
        }

        return $drawings;
    }
}
