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
        $deposit = DepositFee::orderIncludedTotal($order);
        $currency = ['currency' => $order->get_currency()];

        return new self(
            (string) wc_price(self::subtotalOf($order), $currency),
            $deposit > 0 ? (string) wc_price($deposit, $currency) : '',
            CouponView::fromOrder($order),
            FeeView::fromOrder($order),
            self::taxLinesOf($order),
            (string) $order->get_formatted_order_total(),
        );
    }

    /**
     * @return list<array{label: string, amount: string}>
     */
    public static function taxLinesOf(\WC_Order $order): array
    {
        return array_values(array_map(
            static fn (\stdClass $tax): array => [
                'label' => (string) $tax->label,
                'amount' => (string) wc_price((float) $tax->amount, ['currency' => $order->get_currency()]),
            ],
            $order->get_tax_totals(),
        ));
    }

    public static function subtotalOf(\WC_Order $order): float
    {
        return array_sum(array_map(
            static fn (\WC_Order_Item $item): float => (float) $order->get_line_subtotal($item, TaxDisplay::ordersIncludeTax()),
            $order->get_items(),
        ));
    }
}
