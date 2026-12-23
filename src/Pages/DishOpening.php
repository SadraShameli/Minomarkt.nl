<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;
use App\Product\ProductLabel;
use App\ThirdParty\Woo\QuickViewProduct;
use Timber\Image;
use Timber\Timber;

final readonly class DishOpening
{
    private const int LONG_NAME = 44;

    private const int LONG_TEXT = 260;

    /**
     * @param list<Image> $photos
     * @param list<ProductLabel> $labels
     * @param list<string> $allergens
     * @param list<string> $conflicts
     */
    private function __construct(
        public string $title,
        public string $textHtml,
        public array $photos,
        public array $labels,
        public array $allergens,
        public array $conflicts,
        public int $longestWord,
        public bool $isLong,
    ) {
    }

    public static function of(\WC_Product $product, QuickViewProduct $window): self
    {
        $title = HtmlText::plain($product->get_name());
        $text = $product->get_description() ?: $product->get_short_description();

        return new self(
            title: $title,
            textHtml: $text,
            photos: self::photos($product),
            labels: ProductLabel::forProduct($product->get_id()),
            allergens: array_map(static fn (\WP_Term $term): string => HtmlText::plain($term->name), $window->allergens),
            conflicts: array_map(HtmlText::plain(...), array_values($window->conflictNames)),
            longestWord: max(array_map(mb_strlen(...), explode(' ', $title))),
            isLong: mb_strlen($title) > self::LONG_NAME || mb_strlen(HtmlText::plain($text)) > self::LONG_TEXT,
        );
    }

    /**
     * @return list<Image>
     */
    private static function photos(\WC_Product $product): array
    {
        $ids = array_unique(array_filter(array_map(intval(...), [$product->get_image_id(), ...$product->get_gallery_image_ids()])));

        return array_values(array_filter(array_map(Timber::get_image(...), $ids)));
    }
}
