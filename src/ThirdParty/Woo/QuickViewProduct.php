<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Helpers\AllergenConflict;
use App\Product\Product;
use App\Product\ProductLabel;
use App\ThirdParty\ACF\Taxonomies\TaxonomyAllergen;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ResolvedOptionGroup;

final readonly class QuickViewProduct
{
    /** @var list<\WP_Term> */
    public array $allergens;

    /** @var array<int, string> */
    public array $conflictNames;

    public function __construct(private \WC_Product $product)
    {
        $terms = wp_get_post_terms($product->get_id(), TaxonomyAllergen::$taxonomyName, ['fields' => 'all']);
        $this->allergens = is_wp_error($terms) ? [] : array_values($terms);
        $ids = array_map(static fn (\WP_Term $term): int => $term->term_id, $this->allergens);
        $this->conflictNames = AllergenConflict::namesFor(AllergenConflict::conflictingIds($ids));
    }

    /** @return array{product: \WC_Product, permalink: string, priceHtml: string, hasPriceDetails: bool, labels: list<ProductLabel>, productOptions: array<int, array<string, mixed>>, allergenNames: list<string>, allergenConflictNames: array<int, string>} */
    public function context(): array
    {
        $priceHtml = $this->product->get_price_html();

        return [
            'product' => $this->product,
            'permalink' => $this->product->get_permalink(),
            'priceHtml' => $priceHtml,
            'hasPriceDetails' => $priceHtml !== wc_price((float) wc_get_price_to_display($this->product)),
            'labels' => ProductLabel::forProduct($this->product->get_id()),
            'productOptions' => array_map(
                static fn (ResolvedOptionGroup $group): array => $group->toArray(),
                ProductOptions::registry()->getForProduct($this->product->get_id()),
            ),
            'allergenNames' => array_map(static fn (\WP_Term $term): string => $term->name, $this->allergens),
            'allergenConflictNames' => $this->conflictNames,
        ];
    }

    public function preorderDeadline(): ?int
    {
        $preorder = Product::from($this->product)->preorder();

        return $preorder !== null && $preorder->isOpenNow()
            ? min($preorder->orderUntil->getTimestamp() + 1, $preorder->pickupDate->modify('+1 day')->getTimestamp())
            : null;
    }
}
