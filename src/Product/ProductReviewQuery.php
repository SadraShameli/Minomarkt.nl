<?php

declare(strict_types=1);

namespace App\Product;

final class ProductReviewQuery
{
    /**
     * @return list<ProductReview>
     */
    public static function latestApproved(int $productId, int $limit): array
    {
        if ($productId <= 0 || $limit <= 0) {
            return [];
        }

        $comments = get_comments([
            'post_id' => $productId,
            'status' => 'approve',
            'type' => 'review',
            'parent' => 0,
            'number' => $limit,
            'orderby' => 'comment_date_gmt',
            'order' => 'DESC',
        ]);

        if (!is_array($comments)) {
            return [];
        }

        $reviews = [];
        foreach ($comments as $comment) {
            if ($comment instanceof \WP_Comment) {
                $reviews[] = ProductReview::fromComment($comment);
            }
        }

        return $reviews;
    }
}
