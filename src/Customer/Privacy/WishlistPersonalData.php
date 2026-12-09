<?php

declare(strict_types=1);

namespace App\Customer\Privacy;

use App\Customer\Wishlist;

final class WishlistPersonalData implements PersonalDataSource
{
    private const GROUP_ID = 'mino-verlanglijst';

    public function export(int $userId): array
    {
        $items = [];
        foreach (Wishlist::loadFor($userId)->productIds as $productId) {
            $product = wc_get_product($productId);
            $items[] = new PersonalDataItem(self::GROUP_ID, __('Verlanglijst', 'minomarkt'), sprintf('%s-%d', self::GROUP_ID, $productId), [
                new PersonalDataField(
                    __('Product', 'minomarkt'),
                    $product instanceof \WC_Product ? $product->get_name() : sprintf('#%d', $productId),
                ),
            ]);
        }

        return $items;
    }

    public function erase(int $userId): ErasureResult
    {
        return new ErasureResult(Wishlist::forget($userId), false);
    }
}
