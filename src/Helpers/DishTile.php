<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Product\ProductLabel;
use App\Product\ProductTaxonomy;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use Timber\Image;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final readonly class DishTile
{
    /**
     * @param list<ProductLabel> $labels
     */
    private function __construct(
        public \WC_Product $product,
        public string $name,
        public string $url,
        public string $text,
        public string $category,
        public ?Image $photo,
        public array $labels,
        public bool $hasAllergenConflict,
        public ?PreorderView $preorder,
        public bool $isPricedFrom,
    ) {
    }

    /**
     * @param ProductCard $card
     */
    public static function fromCard(array $card): ?self
    {
        $product = wc_get_product($card['post']->ID);
        if (!$product instanceof \WC_Product) {
            return null;
        }

        return new self(
            product: $product,
            name: HtmlText::plain($product->get_name()),
            url: (string) $product->get_permalink(),
            text: HtmlText::plain($product->get_short_description()),
            category: self::category($product),
            photo: PostImage::of($card['post']),
            labels: $card['productLabels'],
            hasAllergenConflict: $card['hasAllergenConflict'],
            preorder: PreorderView::forProduct($product),
            isPricedFrom: ProductOptions::prices()->dependsOnChoice($product),
        );
    }

    /**
     * @param list<ProductCard> $cards
     * @return list<self>
     */
    public static function listOf(array $cards): array
    {
        return array_values(array_filter(array_map(self::fromCard(...), $cards)));
    }

    public function isSoldOut(): bool
    {
        return $this->preorder === null && !$this->product->is_in_stock();
    }

    public function isUnavailable(): bool
    {
        return !$this->product->is_in_stock() || $this->preorder?->isOpen === false;
    }

    private static function category(\WC_Product $product): string
    {
        $terms = get_the_terms($product->get_id(), ProductTaxonomy::Category->value);
        $first = is_array($terms) ? array_first($terms) : null;

        return $first instanceof \WP_Term ? HtmlText::plain($first->name) : '';
    }
}
