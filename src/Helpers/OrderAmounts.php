<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Woo\DepositFee;

final readonly class OrderAmounts
{
    /**
     * @param array<int, CouponView> $coupons
     * @param array<int, FeeView> $fees
     * @param list<array{label: string, amount: string}> $taxLines
     */
    private function __construct(
        public string $subtotalHtml,
        public string $depositHtml,
        public array $coupons,
        public array $fees,
        public array $taxLines,
        public string $totalHtml,
    ) {
    }

    public static function of(\WC_Order $order): self
    {
        $subtotal = 0.0;
        foreach ($order->get_items() as $item) {
            if ($item instanceof \WC_Order_Item_Product) {
                $subtotal += (float) $order->get_line_subtotal($item, TaxDisplay::ordersIncludeTax(), false);
            }
        }

        $deposit = DepositFee::orderIncludedTotal($order);
        $currency = ['currency' => $order->get_currency()];

        $taxLines = [];
        foreach ($order->get_tax_totals() as $tax) {
            $taxLines[] = ['label' => (string) $tax->label, 'amount' => (string) wc_price((float) $tax->amount, $currency)];
        }

        return new self(
            (string) wc_price($subtotal, $currency),
            $deposit > 0 ? (string) wc_price($deposit, $currency) : '',
            CouponView::fromOrder($order),
            FeeView::fromOrder($order),
            $taxLines,
            (string) $order->get_formatted_order_total(),
        );
    }
}
