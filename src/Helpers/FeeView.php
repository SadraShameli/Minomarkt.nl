<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class FeeView
{
    public function __construct(
        public string $label,
        public float $amount,
        public string $amountHtml,
        public bool $isDiscount,
    ) {
    }

    /**
     * @return array<int, self>
     */
    public static function fromCart(\WC_Cart $cart): array
    {
        $views = [];
        foreach ($cart->get_fees() as $fee) {
            if (!$fee instanceof \stdClass) {
                continue;
            }
            $total = (float) ($fee->total ?? $fee->amount ?? 0.0);
            $amount = $cart->display_prices_including_tax() ? $total + (float) ($fee->tax ?? 0.0) : $total;
            if (self::roundsToZero($amount)) {
                continue;
            }
            $views[] = new self((string) ($fee->name ?? ''), $amount, (string) wc_price($amount), $total < 0);
        }

        return PackageFeeOrder::ofCart($cart)->sorted($views, static fn (self $view): string => $view->label);
    }

    /**
     * @return array<int, self>
     */
    public static function fromOrder(\WC_Order $order): array
    {
        $views = [];
        foreach ($order->get_fees() as $fee) {
            if (!$fee instanceof \WC_Order_Item_Fee) {
                continue;
            }
            $total = (float) $fee->get_total() + (TaxDisplay::ordersIncludeTax() ? (float) $fee->get_total_tax() : 0.0);
            if (self::roundsToZero($total)) {
                continue;
            }
            $views[] = new self((string) $fee->get_name(), $total, (string) wc_price($total), $total < 0);
        }

        return PackageFeeOrder::ofOrder($order)->sorted($views, static fn (self $view): string => $view->label);
    }

    /**
     * @return array{label: string, amountHtml: string, isDiscount: bool}
     */
    public function toArray(): array
    {
        return ['label' => $this->label, 'amountHtml' => $this->amountHtml, 'isDiscount' => $this->isDiscount];
    }

    private static function roundsToZero(float $amount): bool
    {
        return round($amount, wc_get_price_decimals()) === 0.0;
    }
}
