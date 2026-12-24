<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Core\WooContext;
use App\Pages\DishAction;
use App\ThirdParty\Bundle\BundleReference;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;

final readonly class DishInCart
{
    private function __construct(
        public bool $isDirect,
        public string $key,
        public int $quantity,
    ) {
    }

    public static function of(\WC_Product $product): self
    {
        $key = '';
        $quantity = 0;
        foreach (WooContext::cart()?->get_cart() ?? [] as $itemKey => $item) {
            if ((int) ($item['product_id'] ?? 0) === $product->get_id() && BundleReference::inItem($item) === null) {
                $key = (string) $itemKey;
                $quantity += (int) ($item['quantity'] ?? 0);
            }
        }

        return new self(
            DishAction::for($product, ProductOptions::registry()->getForProduct($product->get_id()) !== []) === DishAction::Direct,
            $key,
            $quantity,
        );
    }
}
