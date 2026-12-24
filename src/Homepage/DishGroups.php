<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Content\PostStatus;
use App\Helpers\ProductCardContext;
use App\Helpers\ProductSelection;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final class DishGroups
{
    private const int DISHES_PER_GROUP = 6;

    /**
     * @param array<array-key, mixed> $favourites
     * @return list<DishGroup>
     */
    public static function build(array $favourites): array
    {
        EdgeCacheTag::ProductCatalogue->tag();
        $groups = [];
        foreach ([DishCategory::favourites(), ...DishCategory::all()] as $category) {
            $dishes = self::dishes($category->slugs === [] ? ProductSelection::build($favourites) : self::cards($category));
            if ($dishes !== []) {
                $groups[] = new DishGroup($category, $dishes);
            }
        }

        return $groups;
    }

    /**
     * @return list<ProductCard>
     */
    private static function cards(DishCategory $category): array
    {
        $productIds = wc_get_products([
            'category' => $category->slugs,
            'limit' => -1,
            'order' => 'ASC',
            'orderby' => 'menu_order',
            'return' => 'ids',
            'status' => PostStatus::Publish->value,
            'stock_status' => 'instock',
            'visibility' => 'catalog',
        ]);

        $cards = [];
        foreach (is_array($productIds) ? $productIds : [] as $productId) {
            if (count($cards) === self::DISHES_PER_GROUP) {
                break;
            }
            $product = wc_get_product($productId);
            $post = get_post($productId);
            if ($post instanceof \WP_Post && $product instanceof \WC_Product && $product->is_visible() && has_post_thumbnail($post)) {
                $cards[] = ProductCardContext::build($post);
            }
        }

        return $cards;
    }

    /**
     * @param list<ProductCard> $cards
     * @return list<Dish>
     */
    private static function dishes(array $cards): array
    {
        $dishes = [];
        foreach ($cards as $card) {
            $dish = Dish::fromCard($card);
            if ($dish !== null) {
                $dishes[] = $dish;
            }
        }

        return array_slice($dishes, 0, self::DISHES_PER_GROUP);
    }
}
