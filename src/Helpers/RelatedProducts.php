<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Content\PostStatus;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final class RelatedProducts
{
    /**
     * @return list<ProductCard>
     */
    public static function cards(int $productId): array
    {
        $related = wc_get_related_products($productId, ProductSelection::MAX_PRODUCTS);
        $popular = wc_get_products([
            'status' => PostStatus::Publish->value,
            'visibility' => 'catalog',
            'stock_status' => 'instock',
            'orderby' => 'popularity',
            'order' => 'DESC',
            'limit' => ProductSelection::MAX_PRODUCTS * 2,
            'exclude' => array_merge([$productId], $related),
            'return' => 'ids',
        ]);

        return ProductSelection::build(array_merge($related, is_array($popular) ? $popular : []));
    }
}
