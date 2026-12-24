<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Bundle\BundleReference;
use App\ThirdParty\Woo\CartLinePrice;

final readonly class CartItemView
{
    /**
     * @param array<int, array{label: string, value: string, deltaHtml: string}> $attributes
     */
    public function __construct(
        public string $key,
        public int $productId,
        public int $variationId,
        public string $name,
        public float $qty,
        public string $unitPriceHtml,
        public float $unitPrice,
        public float $lineSubtotal,
        public string $lineSubtotalHtml,
        public string $image,
        public int $photoId,
        public string $permalink,
        public array $attributes,
        public bool $inStock,
        public bool $hasAllergenConflict,
        public ?BundleReference $bundle,
        public Ga4Item $analytics,
        public string $savingsHtml = '',
    ) {
    }

    /**
     * @param array<string, mixed> $item
     */
    public static function fromCartItem(string $key, array $item, string $imageSize): self
    {
        /** @var \WC_Product $product */
        $product = $item['data'];

        $imageId = $product->get_image_id();
        $image = $imageId
            ? (string) wp_get_attachment_image_url((int) $imageId, $imageSize)
            : (string) wc_placeholder_img_src($imageSize);

        $productAllergenIds = wp_get_post_terms((int) $item['product_id'], 'allergen', ['fields' => 'ids']);
        $hasAllergenConflict = !is_wp_error($productAllergenIds)
            && AllergenConflict::conflictingIds($productAllergenIds) !== [];

        $price = CartLinePrice::of($item);

        return new self(
            key: $key,
            productId: (int) $item['product_id'],
            variationId: (int) ($item['variation_id'] ?? 0),
            name: (string) $product->get_name(),
            qty: (float) $item['quantity'],
            unitPriceHtml: (string) wc_price($price->unit),
            unitPrice: $price->unit,
            lineSubtotal: $price->line,
            lineSubtotalHtml: (string) wc_price($price->line),
            image: $image,
            photoId: (int) $imageId,
            permalink: $product->is_visible() ? (string) $product->get_permalink() : '',
            attributes: CartContext::buildItemAttributes($item, $product),
            inStock: $product->is_in_stock(),
            hasAllergenConflict: $hasAllergenConflict,
            bundle: BundleReference::inItem($item),
            analytics: Ga4Item::fromCartItem($item, (int) $item['quantity']),
        );
    }

    public function times(int $copies): self
    {
        $lineSubtotal = round($this->lineSubtotal, wc_get_price_decimals()) * $copies;

        return clone($this, [
            'qty' => $this->qty * $copies,
            'lineSubtotal' => $lineSubtotal,
            'lineSubtotalHtml' => (string) wc_price($lineSubtotal),
        ]);
    }

    public function withSavings(float $savings): self
    {
        return clone($this, ['savingsHtml' => $savings > 0 ? (string) wc_price($savings) : '']);
    }
}
