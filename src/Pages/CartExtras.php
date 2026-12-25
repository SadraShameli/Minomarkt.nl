<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Cache\CacheGroup;
use App\Core\Cache\StampedCache;
use App\Core\Content\PostStatus;
use App\Helpers\DishTile;
use App\Helpers\ProductSelection;
use App\Product\CategoryKind;
use App\Product\DishCategories;
use App\Product\DishKind;
use App\Product\Product;

final class CartExtras
{
    private const int MOST = 6;

    /**
     * @return list<DishTile>
     */
    public static function tiles(?\WC_Cart $cart): array
    {
        if ($cart === null || $cart->is_empty()) {
            return [];
        }

        $inCart = array_map(intval(...), array_column($cart->get_cart(), 'product_id'));
        $linked = array_map(intval(...), $cart->get_cross_sells());

        return DishTile::listOf(ProductSelection::build(self::firstOnSale(array_values(array_unique([
            ...array_diff($linked, $inCart),
            ...array_diff(self::drinksAndDesserts(), $inCart),
        ])))));
    }

    /**
     * @param list<int> $ids
     * @return list<int>
     */
    private static function firstOnSale(array $ids): array
    {
        $onSale = [];
        foreach ($ids as $id) {
            if (count($onSale) === self::MOST) {
                break;
            }
            $product = Product::published($id)?->wc();
            if ($product !== null && $product->is_visible() && $product->is_in_stock()) {
                $onSale[] = $id;
            }
        }

        return $onSale;
    }

    /**
     * @return list<int>
     */
    private static function drinksAndDesserts(): array
    {
        return StampedCache::open(CacheGroup::CartExtras, DAY_IN_SECONDS)->remember('drinks-and-desserts', self::readDrinksAndDesserts(...));
    }

    /**
     * @return list<int>
     */
    private static function readDrinksAndDesserts(): array
    {
        $categories = DishCategories::slugsOf(CategoryKind::Drinks, CategoryKind::Desserts);
        $products = $categories === [] ? [] : wc_get_products([
            'category' => $categories,
            'limit' => -1,
            'order' => 'ASC',
            'orderby' => 'menu_order',
            'status' => PostStatus::Publish->value,
        ]);

        $kinds = [];
        foreach (is_array($products) ? $products : [] as $product) {
            if ($product instanceof \WC_Product && has_post_thumbnail($product->get_id())) {
                $kinds[DishKind::ofProduct($product)->name ?? ''][] = $product->get_id();
            }
        }

        $mixed = [];
        for ($turn = 0; array_any($kinds, static fn (array $ids): bool => isset($ids[$turn])); ++$turn) {
            array_push($mixed, ...array_column($kinds, $turn));
        }

        return $mixed;
    }
}
