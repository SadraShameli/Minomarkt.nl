<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Bundle\BundleReference;
use App\ThirdParty\Woo\ProductOptions\DishChoice;

final readonly class CartItemResponse
{
    /**
     * @param list<DishChoice> $attributes
     */
    private function __construct(
        public string $key,
        public int $productId,
        public int $variationId,
        public string $name,
        public float $qty,
        public string $priceHtml,
        public float $unitPrice,
        public string $lineSubtotal,
        public string $image,
        public string $permalink,
        public array $attributes,
        public bool $hasAllergenConflict,
        public bool $inStock,
        public ?BundleReference $bundle,
    ) {
    }

    public static function of(CartItemView $item): self
    {
        return new self(
            key: $item->key,
            productId: $item->productId,
            variationId: $item->variationId,
            name: $item->name,
            qty: $item->qty,
            priceHtml: $item->unitPriceHtml,
            unitPrice: $item->unitPrice,
            lineSubtotal: $item->lineSubtotalHtml,
            image: $item->image,
            permalink: $item->permalink,
            attributes: $item->attributes,
            hasAllergenConflict: $item->hasAllergenConflict,
            inStock: $item->inStock,
            bundle: $item->bundle,
        );
    }
}
