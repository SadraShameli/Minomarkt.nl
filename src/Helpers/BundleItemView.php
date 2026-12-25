<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Product\Product;
use App\Product\ProductLabel;
use App\ThirdParty\Bundle\BundleItem;

final readonly class BundleItemView
{
    /**
     * @param list<ProductLabel> $labels
     */
    private function __construct(
        public int $productId,
        public string $name,
        public string $description,
        public array $labels,
        public ?int $imageId,
        public string $permalink,
        public int $quantity,
        public string $unitPriceHtml,
        public string $lineHtml,
        public bool $inStock,
    ) {
    }

    public static function of(BundleItem $item): ?self
    {
        $product = wc_get_product($item->productId);
        if (!$product instanceof \WC_Product) {
            return null;
        }

        $imageId = (int) $product->get_image_id();
        $unitPrice = (float) $product->get_price();

        return new self(
            productId: $item->productId,
            name: HtmlText::plain($product->get_name()),
            description: HtmlText::plain(Product::from($product)->blurb()),
            labels: ProductLabel::forProduct($item->productId),
            imageId: $imageId !== 0 ? $imageId : null,
            permalink: (string) get_permalink($item->productId),
            quantity: $item->quantity,
            unitPriceHtml: (string) wc_price($unitPrice),
            lineHtml: (string) wc_price($unitPrice * $item->quantity),
            inStock: $item->isAvailable(),
        );
    }
}
