<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;

final class AddToCartEligibility
{
    public static function allows(mixed $product): bool
    {
        if (!OptionsRepository::instance()->shopping()->isShoppingEnabled()) {
            return false;
        }

        if (!class_exists('WC_Product') || !$product instanceof \WC_Product) {
            return false;
        }

        return $product->is_purchasable() && $product->is_in_stock();
    }
}
