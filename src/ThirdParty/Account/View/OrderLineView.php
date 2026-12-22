<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\TaxDisplay;
use App\ThirdParty\Woo\ProductOptions\OptionAttributes;

final readonly class OrderLineView
{
    /**
     * @param array<int, array{label: string, value: string, deltaHtml: string}> $attributes
     */
    public function __construct(
        public string $name,
        public int $photoId,
        public string $placeholderUrl,
        public string $url,
        public int $quantity,
        public string $unitPriceHtml,
        public string $subtotalHtml,
        public array $attributes,
    ) {
    }

    public static function fromItem(\WC_Order $order, \WC_Order_Item_Product $item): self
    {
        $product = $item->get_product();
        $quantity = (int) $item->get_quantity();
        $subtotal = (float) $order->get_line_subtotal($item, TaxDisplay::ordersIncludeTax(), false);
        $currency = ['currency' => $order->get_currency()];

        return new self(
            name: (string) $item->get_name(),
            photoId: $product instanceof \WC_Product ? (int) $product->get_image_id() : 0,
            placeholderUrl: (string) wc_placeholder_img_src('woocommerce_thumbnail'),
            url: $product instanceof \WC_Product && $product->is_visible() ? (string) $product->get_permalink() : '',
            quantity: $quantity,
            unitPriceHtml: (string) wc_price($quantity > 0 ? $subtotal / $quantity : 0.0, $currency),
            subtotalHtml: (string) wc_price($subtotal, $currency),
            attributes: OptionAttributes::fromFormattedMeta($item),
        );
    }
}
