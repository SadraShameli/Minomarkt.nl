<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\HtmlText;
use App\Helpers\PostImage;
use App\Helpers\ProductCardContext;
use Timber\Image;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final readonly class Dish
{
    private const int LONG_WORD = 10;

    private function __construct(
        public \WC_Product $product,
        public string $name,
        public DishName $title,
        public bool $hasLongWord,
        public string $text,
        public string $url,
        public ?DishPrice $price,
        public Image $photo,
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
            hasLongWord: max(array_map(mb_strlen(...), explode(' ', $name))) >= self::LONG_WORD,
            text: HtmlText::plain($product->get_short_description()),
            url: (string) $product->get_permalink(),
            price: DishPrice::of($product),
            photo: $photo,
        );
    }
}
