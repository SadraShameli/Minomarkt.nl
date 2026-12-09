<?php

declare(strict_types=1);

namespace App\Product;

final readonly class DisplayPrice
{
    private function __construct(public float $amount)
    {
    }

    public static function fromCatalog(\WC_Product $product, float $price): self
    {
        return new self((float) wc_get_price_to_display($product, ['price' => $price]));
    }

    public static function minimumVariation(\WC_Product_Variable $product): self
    {
        return new self((float) $product->get_variation_price('min', true));
    }

    public function html(): string
    {
        return (string) wc_price($this->amount);
    }
}
