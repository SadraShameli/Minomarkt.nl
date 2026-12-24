<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Product\IngredientTerms;
use App\Product\ProductLabel;
use App\ThirdParty\ACF\Taxonomies\TaxonomyAllergen;
use App\ThirdParty\ACF\Taxonomies\TaxonomyIngredient;

/**
 * @phpstan-type ProductCard array{post: \WP_Post, showRating: bool, productCategories: list<\WP_Term>, productIngredients: array<int, \WP_Term>, productAllergens: list<\WP_Term>, productLabels: list<ProductLabel>, hasAllergenConflict: bool}
 */
final class ProductCardContext
{
    /**
     * @return ProductCard
     */
    public static function build(\WP_Post $post): array
    {
        $allergens = self::terms($post->ID, TaxonomyAllergen::$taxonomyName);

        return [
            'post' => $post,
            'showRating' => true,
            'productCategories' => self::terms($post->ID, 'product_cat'),
            'productIngredients' => IngredientTerms::sortByParentOrder(self::terms($post->ID, TaxonomyIngredient::$taxonomyName)),
            'productAllergens' => $allergens,
            'productLabels' => ProductLabel::forProduct($post->ID),
            'hasAllergenConflict' => AllergenConflict::conflictingIds(array_map(static fn (\WP_Term $term): int => $term->term_id, $allergens)) !== [],
        ];
    }

    /**
     * @return list<\WP_Term>
     */
    private static function terms(int $productId, string $taxonomy): array
    {
        $terms = wp_get_post_terms($productId, $taxonomy, ['fields' => 'all']);
        if (is_wp_error($terms)) {
            error_log(sprintf('[Mino ProductCard] product=%d taxonomy=%s error=%s', $productId, $taxonomy, $terms->get_error_code()));

            return [];
        }

        return array_values($terms);
    }
}
