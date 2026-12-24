<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final readonly class BundleItem
{
    public function __construct(
        public int $productId,
        public int $quantity,
    ) {
    }

    public function isAvailable(int $packages = 1): bool
    {
        $product = wc_get_product($this->productId);

        return $product instanceof \WC_Product
            && $product->is_purchasable()
            && $product->is_in_stock()
            && $product->has_enough_stock($this->quantity * $packages);
    }
}
