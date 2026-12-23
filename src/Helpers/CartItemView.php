<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Analytics\Ga4Item;

final readonly class CartItemView
{
    /**
     * @param array<int, array{label: string, value: string, deltaHtml: string}> $attributes
     * @param array{id: int, token: string, title: string}|null $bundle
     */
    public function __construct(
        public string $key,
        public int $productId,
        public int $variationId,
        public string $name,
        public float $qty,
        public string $priceHtml,
        public float $unitPrice,
        public float $lineSubtotal,
        public string $lineSubtotalHtml,
        public string $image,
        public string $permalink,
        public array $attributes,
        public bool $inStock,
        public bool $hasAllergenConflict,
        public ?array $bundle,
        public Ga4Item $analytics,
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

        $unitPrice = (float) wc_get_price_to_display($product);
        $lineSubtotal = (float) $item['line_subtotal'];
        $cart = WC()->cart;
        if ($cart instanceof \WC_Cart && $cart->display_prices_including_tax()) {
            $lineSubtotal += (float) ($item['line_subtotal_tax'] ?? 0.0);
        }

        return new self(
            key: $key,
            productId: (int) $item['product_id'],
            variationId: (int) ($item['variation_id'] ?? 0),
            name: (string) $product->get_name(),
            qty: (float) $item['quantity'],
            priceHtml: (string) wc_price($unitPrice),
            unitPrice: $unitPrice,
            lineSubtotal: $lineSubtotal,
            lineSubtotalHtml: (string) wc_price($lineSubtotal),
            image: $image,
            permalink: $product->is_visible() ? (string) $product->get_permalink() : '',
            attributes: CartContext::buildItemAttributes($item, $product),
            inStock: $product->is_in_stock(),
            hasAllergenConflict: $hasAllergenConflict,
            bundle: CartResponse::bundleData($item),
            analytics: Ga4Item::fromProduct($product, (int) $item['quantity']),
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

    /**
     * @return array<string, mixed>
     */
    public function toContextArray(): array
    {
        return [
            'key' => $this->key,
            'productId' => $this->productId,
            'variationId' => $this->variationId,
            'name' => $this->name,
            'qty' => $this->qty,
            'unitPriceHtml' => $this->priceHtml,
            'lineSubtotalHtml' => $this->lineSubtotalHtml,
            'image' => $this->image,
            'permalink' => $this->permalink,
            'attributes' => $this->attributes,
            'inStock' => $this->inStock,
            'hasAllergenConflict' => $this->hasAllergenConflict,
            'bundle' => $this->bundle,
            'analytics' => $this->analytics->toArray(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toResponseArray(): array
    {
        return [
            'key' => $this->key,
            'productId' => $this->productId,
            'variationId' => $this->variationId,
            'name' => $this->name,
            'qty' => $this->qty,
            'priceHtml' => $this->priceHtml,
            'unitPrice' => $this->unitPrice,
            'lineSubtotal' => $this->lineSubtotalHtml,
            'image' => $this->image,
            'permalink' => $this->permalink,
            'attributes' => $this->attributes,
            'hasAllergenConflict' => $this->hasAllergenConflict,
            'inStock' => $this->inStock,
            'bundle' => $this->bundle,
        ];
    }
}
