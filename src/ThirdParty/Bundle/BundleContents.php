<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Helpers\DrawingLabel;
use App\Product\DishKind;

final class BundleContents
{
    /**
     * @return list<DrawingLabel>
     */
    public static function drawings(Bundle $bundle): array
    {
        $labels = [];
        $counts = [];
        foreach ($bundle->items as $item) {
            $product = wc_get_product($item->productId);
            $kind = $product instanceof \WC_Product ? DishKind::ofProduct($product) : null;
            if ($kind === null) {
                continue;
            }

            $count = ($counts[$kind->name] ?? 0) + $item->quantity * DishKind::piecesOf($product);
            $counts[$kind->name] = $count;
            $labels[$kind->name] = new DrawingLabel($kind->drawing(), $kind->motion(), $kind->label($count));
        }

        return array_values($labels);
    }
}
