<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\AddToCartEligibility;

enum DishAction: string
{
    case Window = 'window';
    case Direct = 'direct';
    case Browse = 'browse';

    public static function for(\WC_Product $product, bool $hasOptions): self
    {
        return match (true) {
            $product->get_price_html() === '', !AddToCartEligibility::allows($product) => self::Browse,
            $hasOptions, !$product->is_type('simple') => self::Window,
            default => self::Direct,
        };
    }
}
