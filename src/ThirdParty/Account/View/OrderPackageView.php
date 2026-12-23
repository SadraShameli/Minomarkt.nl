<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\TaxDisplay;
use App\ThirdParty\Bundle\OrderedPackage;

final readonly class OrderPackageView
{
    private function __construct(
        public string $title,
        public int $quantity,
        public string $unitPriceHtml,
        public string $savingsHtml,
        public string $totalHtml,
    ) {
    }

    public static function of(\WC_Order $order, OrderedPackage $package): self
    {
        $dishes = array_sum(array_map(
            static fn (\WC_Order_Item_Product $item): float => (float) $order->get_line_subtotal($item, TaxDisplay::ordersIncludeTax()),
            array_merge(...$package->copies),
        ));
        $quantity = $package->quantity();
        $savings = $package->savings * $quantity;
        $currency = ['currency' => $order->get_currency()];

        return new self(
            title: $package->title,
            quantity: $quantity,
            unitPriceHtml: (string) wc_price(($dishes - $savings) / $quantity, $currency),
            savingsHtml: $savings > 0 ? (string) wc_price($savings, $currency) : '',
            totalHtml: (string) wc_price($dishes - $savings, $currency),
        );
    }
}
