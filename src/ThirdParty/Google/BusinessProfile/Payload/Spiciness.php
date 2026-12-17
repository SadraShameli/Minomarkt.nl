<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\Product\ProductLabel;

enum Spiciness: string
{
    case Medium = 'MEDIUM';

    public static function forProduct(int $productId): ?self
    {
        return in_array(ProductLabel::Spicy, ProductLabel::forProduct($productId), true) ? self::Medium : null;
    }
}
