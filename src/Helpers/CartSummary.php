<?php

declare(strict_types=1);

namespace App\Helpers;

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
        return new self(
            (int) $cart->get_cart_contents_count(),
            (string) $cart->get_cart_subtotal(),
            (string) $cart->get_total(),
        );
    }
}
