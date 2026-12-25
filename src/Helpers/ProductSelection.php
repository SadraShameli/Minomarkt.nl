<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Content\PostStatus;
use App\Product\Product;
use App\Core\Cache\EdgeCacheTag;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final class ProductSelection
{
    public const int MAX_PRODUCTS = 12;

    /**
     * @param array<array-key, mixed> $values
     * @return list<ProductCard>
     */
    public static function build(array $values): array
    {
        EdgeCacheTag::ProductCatalogue->tag();
        $ids = [];
        foreach ($values as $value) {
            if ((is_int($value) || (is_string($value) && ctype_digit($value))) && (int) $value > 0) {
                $ids[] = (int) $value;
            }
        }

        $ids = array_values(array_unique($ids));
        _prime_post_caches($ids);
        _prime_post_caches(array_filter(array_map(get_post_thumbnail_id(...), $ids)), false);

        $cards = [];
        foreach ($ids as $id) {
            if (count($cards) === self::MAX_PRODUCTS) {
                break;
            }
            $product = Product::find($id);
            if ($product === null || $product->wc()->get_status() !== PostStatus::Publish->value || !$product->wc()->is_visible() || !$product->wc()->is_in_stock()) {
                continue;
            }

            $post = get_post($id);
            if ($post instanceof \WP_Post) {
                $cards[] = ProductCardContext::build($post);
            }
        }

        return $cards;
    }
}
