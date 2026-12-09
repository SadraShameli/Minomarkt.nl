<?php

declare(strict_types=1);

namespace App\Schema;

use App\Product\Product;

enum Availability: string
{
    case IN_STOCK = 'https://schema.org/InStock';

    case OUT_OF_STOCK = 'https://schema.org/OutOfStock';

    case PRE_ORDER = 'https://schema.org/PreOrder';

    public static function fromProduct(\WC_Product $product): self
    {
        $domain = Product::from($product);
        if (!$domain->isPreorder()) {
            return $product->is_in_stock() ? self::IN_STOCK : self::OUT_OF_STOCK;
        }

        $preorder = $domain->preorder();

        return $preorder !== null && $preorder->isOpenNow() && $product->is_in_stock() ? self::PRE_ORDER : self::OUT_OF_STOCK;
    }
}
