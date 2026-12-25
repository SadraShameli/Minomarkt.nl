<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Content\PostStatus;
use App\Helpers\DishTile;
use App\Helpers\ProductSelection;
use App\Product\CategoryKind;
use App\Product\DishCategories;
use App\Product\DishKind;

final class CartExtras
{
    private const int MOST = 6;

    /**
     * @return list<DishTile>
     */
    public static function tiles(?\WC_Cart $cart): array
    {
        $inCart = array_map(intval(...), array_column($cart?->get_cart() ?? [], 'product_id'));
        $linked = array_map(intval(...), $cart?->get_cross_sells() ?? []);
        $extras = array_slice(array_diff(self::drinksAndDesserts(), $inCart, $linked), 0, self::MOST);

        return DishTile::listOf(array_slice(ProductSelection::build([...array_diff($linked, $inCart), ...$extras]), 0, self::MOST));
    }

    /**
     * @return list<int>
     */
    private static function drinksAndDesserts(): array
    {
        $categories = DishCategories::slugsOf(CategoryKind::Drinks, CategoryKind::Desserts);
        $products = $categories === [] ? [] : wc_get_products([
            'category' => $categories,
            'limit' => -1,
            'order' => 'ASC',
            'orderby' => 'menu_order',
            'status' => PostStatus::Publish->value,
            'stock_status' => 'instock',
            'visibility' => 'catalog',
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
