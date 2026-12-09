<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

use App\Product\ProductTaxonomy;
use App\ThirdParty\Bundle\Bundle;

final class BundleFacetIndexer
{
    /**
     * @param array{defaults: array<string, mixed>, facet: array<string, mixed>} $params
     */
    public function indexCategories(bool $bypass, array $params): bool
    {
        if (($params['facet']['source'] ?? null) !== BundleFacet::CATEGORY_SOURCE) {
            return $bypass;
        }

        $defaults = $params['defaults'];
        $postId = (int) ($defaults['post_id'] ?? 0);
        $bundle = get_post_type($postId) === Bundle::POST_TYPE ? Bundle::find($postId) : null;
        if ($bundle === null) {
            return true;
        }

        $indexed = [];
        foreach ($bundle->items as $item) {
            $terms = get_the_terms($item->productId, ProductTaxonomy::Category->value);
            if (!is_array($terms)) {
                continue;
            }

            foreach ($terms as $term) {
                if (isset($indexed[$term->term_id])) {
                    continue;
                }
                $indexed[$term->term_id] = true;

                FWP()->indexer->index_row(array_merge($defaults, [
                    'facet_value' => $term->slug,
                    'facet_display_value' => $term->name,
                    'term_id' => $term->term_id,
                ]));
            }
        }

        return true;
    }
}
