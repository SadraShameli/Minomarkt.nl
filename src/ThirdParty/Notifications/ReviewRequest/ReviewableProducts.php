<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

final class ReviewableProducts
{
    private const MAX = 5;

    private const PRODUCT_POST_TYPE = 'product';

    private const PUBLISHED = 'publish';

    /**
     * @return list<int>
     */
    public static function forOrder(\WC_Order $order): array
    {
        $productIds = [];
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }

            $productId = $item->get_product_id();
            if ($productId <= 0 || in_array($productId, $productIds, true) || !self::isReviewable($productId)) {
                continue;
            }

            $productIds[] = $productId;
            if (count($productIds) >= self::MAX) {
                break;
            }
        }

        return $productIds;
    }

    private static function isReviewable(int $productId): bool
    {
        return get_post_type($productId) === self::PRODUCT_POST_TYPE
            && get_post_status($productId) === self::PUBLISHED
            && comments_open($productId);
    }
}
