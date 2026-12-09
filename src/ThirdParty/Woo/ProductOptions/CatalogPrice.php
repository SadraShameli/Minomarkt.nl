<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Product\DisplayPrice;

final readonly class CatalogPrice
{
    private function __construct(private int $productId, public string $label, public float $amount)
    {
        if (!is_finite($amount)) {
            throw new CatalogPriceUnavailable($productId, CatalogPriceIssue::InvalidAmount);
        }
    }

    public static function base(\WC_Product $product): self
    {
        $raw = $product->get_price();
        if (!is_numeric($raw) || (float) $raw < 0) {
            throw new CatalogPriceUnavailable((int) $product->get_id(), CatalogPriceIssue::InvalidAmount);
        }

        return new self((int) $product->get_id(), '', (float) $raw);
    }

    public function withOption(ResolvedOption $option, string $label): self
    {
        return new self($this->productId, $label, $this->amount + $option->priceDelta);
    }

    public function display(\WC_Product $product): DisplayPrice
    {
        if ($this->amount < 0) {
            throw new CatalogPriceUnavailable($this->productId, CatalogPriceIssue::InvalidAmount);
        }

        return DisplayPrice::fromCatalog($product, $this->amount);
    }
}
