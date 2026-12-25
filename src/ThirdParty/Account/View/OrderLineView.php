<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\TaxDisplay;
use App\Product\PriceUnit;
use App\ThirdParty\Bundle\OrderContents;
use App\ThirdParty\Bundle\OrderedPackage;
use App\ThirdParty\Woo\ProductOptions\DishChoice;

final readonly class OrderLineView
{
    /**
     * @param list<DishChoice> $attributes
     */
    public function __construct(
        public string $name,
        public int $photoId,
        public string $placeholderUrl,
        public string $url,
        public int $quantity,
        public string $unitPriceHtml,
        public PriceUnit $priceUnit,
        public string $subtotalHtml,
        public array $attributes,
        public bool $isInPackage,
        public ?OrderPackageView $package,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(\WC_Order $order): array
    {
        $lines = [];
        foreach (OrderContents::marked($order)->entries as $entry) {
            if (!$entry instanceof OrderedPackage) {
                $lines[] = self::of($order, [$entry]);
                continue;
            }
            foreach ($entry->dishes() as $position => $dish) {
                $lines[] = self::of($order, $dish, true, $position === 0 ? OrderPackageView::of($order, $entry) : null);
            }
        }

        return $lines;
    }

    /**
     * @param non-empty-list<\WC_Order_Item_Product> $items
     */
    private static function of(\WC_Order $order, array $items, bool $isInPackage = false, ?OrderPackageView $package = null): self
    {
        $item = $items[0];
        $product = $item->get_product();
        $quantity = array_sum(array_map(static fn (\WC_Order_Item_Product $line): int => (int) $line->get_quantity(), $items));
        $subtotal = array_sum(array_map(static fn (\WC_Order_Item_Product $line): float => (float) $order->get_line_subtotal($line, TaxDisplay::ordersIncludeTax()), $items));
        $currency = ['currency' => $order->get_currency()];

        return new self(
            name: (string) $item->get_name(),
            photoId: $product instanceof \WC_Product ? (int) $product->get_image_id() : 0,
            placeholderUrl: (string) wc_placeholder_img_src('woocommerce_thumbnail'),
            url: $product instanceof \WC_Product && $product->is_visible() ? (string) $product->get_permalink() : '',
            quantity: $quantity,
            unitPriceHtml: (string) wc_price($quantity > 0 ? $subtotal / $quantity : 0.0, $currency),
            priceUnit: PriceUnit::ofDish((string) $item->get_name()),
            subtotalHtml: (string) wc_price($subtotal, $currency),
            attributes: DishChoice::inOrder($item),
            isInPackage: $isInPackage,
            package: $package,
        );
    }
}
