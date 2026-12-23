<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;
use App\Helpers\PostImage;
use App\Helpers\ProductCardContext;
use App\Helpers\RelatedProducts;
use App\Product\ProductLabel;
use Timber\Image;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final readonly class RelatedDish
{
    private const int MOST_IN_ROW = 6;

    /**
     * @param list<ProductLabel> $labels
     */
    private function __construct(
        public \WC_Product $product,
        public string $name,
        public string $url,
        public ?Image $photo,
        public array $labels,
        public bool $hasAllergenConflict,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listFor(int $productId): array
    {
        $dishes = array_filter(array_map(self::fromCard(...), RelatedProducts::cards($productId)));

        return array_slice(array_values($dishes), 0, self::MOST_IN_ROW);
    }

    /**
     * @param ProductCard $card
     */
    private static function fromCard(array $card): ?self
    {
        $product = wc_get_product($card['post']->ID);

        return $product instanceof \WC_Product ? new self(
            product: $product,
            name: HtmlText::plain($product->get_name()),
            url: (string) $product->get_permalink(),
            photo: PostImage::of($card['post']),
            labels: $card['productLabels'],
            hasAllergenConflict: $card['hasAllergenConflict'],
        ) : null;
    }
}
