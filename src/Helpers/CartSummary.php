<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Bundle\BundleDiscount;
use App\ThirdParty\Woo\CartCount;

final readonly class CartSummary
{
    public function __construct(
        public int $count,
        public string $subtotalHtml,
        public string $totalHtml,
    ) {
    }

    public static function current(): self
    {
        $cart = function_exists('WC') ? WC()->cart : null;

        return $cart instanceof \WC_Cart ? self::fromCart($cart) : new self(0, '', '');
    }

    public static function fromCart(\WC_Cart $cart): self
    {
        $packageDiscounts = array_filter(FeeView::fromCart($cart), static fn (FeeView $fee): bool => BundleDiscount::isLabel($fee->label));

        return new self(
            CartCount::of($cart),
            (string) wc_price((float) $cart->get_displayed_subtotal() + array_sum(array_column($packageDiscounts, 'amount'))),
            (string) $cart->get_total(),
        );
    }
}
