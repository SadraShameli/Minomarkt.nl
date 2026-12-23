<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

final readonly class CartLinePrice
{
    private function __construct(
        public float $unit,
        public float $line,
    ) {
    }

    /**
     * @param array<string, mixed> $item
     */
    public static function of(array $item): self
    {
        $line = (float) ($item['line_subtotal'] ?? 0.0);
        if (WC()->cart->display_prices_including_tax()) {
            $line += (float) ($item['line_subtotal_tax'] ?? 0.0);
        }

        return new self(round($line / max(1, (int) $item['quantity']), wc_get_price_decimals()), $line);
    }
}
