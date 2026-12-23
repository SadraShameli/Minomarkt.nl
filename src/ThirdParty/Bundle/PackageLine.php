<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\ThirdParty\Woo\ProductOptions\OptionChoices;
use App\ThirdParty\Woo\ProductOptions\OrderedOptions;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

final readonly class PackageLine
{
    /**
     * @param array<array-key, mixed> $selections
     */
    public function __construct(
        public int $productId,
        public int $quantity,
        public array $selections,
    ) {
    }

    /**
     * @param array<string, mixed> $cartItem
     */
    public static function fromCartItem(array $cartItem): self
    {
        return new self(
            (int) $cartItem['product_id'],
            (int) $cartItem['quantity'],
            OptionChoices::fromStored($cartItem[ProductOptionsPipeline::CART_META_KEY] ?? null)->input(),
        );
    }

    public static function fromOrderItem(\WC_Order_Item_Product $item): self
    {
        return new self($item->get_product_id(), (int) $item->get_quantity(), OrderedOptions::of($item)->input());
    }
}
