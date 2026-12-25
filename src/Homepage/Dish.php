<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\HtmlText;
use App\Helpers\PostImage;
use App\Helpers\ProductCardContext;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use Timber\Image;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final readonly class Dish
{
    private function __construct(
        public \WC_Product $product,
        public string $name,
        public DishName $title,
        public string $text,
        public string $url,
        public Image $photo,
        public bool $isPricedFrom,
    ) {
    }

    /**
     * @param ProductCard $card
     */
    public static function fromCard(array $card): ?self
    {
        $product = wc_get_product($card['post']->ID);
        $photo = PostImage::of($card['post']);
        if (!$product instanceof \WC_Product || $photo === null) {
            return null;
        }

        $name = HtmlText::plain($product->get_name());

        return new self(
            product: $product,
            name: $name,
            title: DishName::of($name),
            text: HtmlText::plain($product->get_short_description()),
            url: (string) $product->get_permalink(),
            photo: $photo,
            isPricedFrom: ProductOptions::prices()->dependsOnChoice($product),
        );
    }
}
