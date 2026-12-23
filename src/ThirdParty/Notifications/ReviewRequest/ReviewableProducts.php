<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;

final class ReviewableProducts
{
    private const MAX = 5;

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
        return get_post_type($productId) === PostType::Product->value
            && get_post_status($productId) === PostStatus::Publish->value
            && comments_open($productId);
    }
}
