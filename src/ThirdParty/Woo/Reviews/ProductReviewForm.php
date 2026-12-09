<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\Reviews;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class ProductReviewForm implements Bootable
{
    public const HONEYPOT_FIELD = 'mino_hp';

    public const QUERY_ARG = 'mino_review';

    private const PRODUCT_POST_TYPE = 'product';

    private const MODERATOR_CAPABILITY = 'moderate_comments';

    private const STATUS_SPAM = 'spam';

    private const STATUS_TRASH = 'trash';

    private const STATUS_PENDING = 0;

    private const REVIEWS_ANCHOR = '#reviews';

    public function boot(): void
    {
        add_action('pre_comment_on_post', [$this, 'guardSubmission']);
        add_filter('pre_comment_approved', [$this, 'moderate'], 20, 2);
        add_filter('comment_post_redirect', [$this, 'redirectToReviews'], 10, 2);
        add_filter('duplicate_comment_id', [$this, 'allowRepeatReviews'], 10, 2);
    }

    /**
     * @param array<string, mixed> $commentData
     */
    public function allowRepeatReviews(int|string|null $duplicateId, array $commentData): int|string|null
    {
        return $this->isProduct((int) ($commentData['comment_post_ID'] ?? 0)) ? null : $duplicateId;
    }

    public function guardSubmission(int $postId): void
    {
        if (!$this->isProduct($postId) || current_user_can(self::MODERATOR_CAPABILITY)) {
            return;
        }

        if (!FixedWindowLimiter::tooManyRequests(RateLimitScope::ProductReview, ClientAddress::forRateLimiting())) {
            return;
        }

        wp_die(
            esc_html(RateLimitScope::ProductReview->message()),
            esc_html__('Even geduld', 'minomarkt'),
            ['response' => 429, 'back_link' => true],
        );
    }

    /**
     * @param array<string, mixed> $commentData
     */
    public function moderate(int|string|\WP_Error $approved, array $commentData): int|string|\WP_Error
    {
        if ($approved instanceof \WP_Error || in_array($approved, [self::STATUS_SPAM, self::STATUS_TRASH], true)) {
            return $approved;
        }

        if (!$this->isProduct((int) ($commentData['comment_post_ID'] ?? 0))) {
            return $approved;
        }

        if ($this->isHoneypotFilled()) {
            return self::STATUS_SPAM;
        }

        return self::STATUS_PENDING;
    }

    public function redirectToReviews(string $location, \WP_Comment $comment): string
    {
        $postId = (int) $comment->comment_post_ID;
        if (!$this->isProduct($postId)) {
            return $location;
        }

        $permalink = get_permalink($postId);
        if (!is_string($permalink) || $permalink === '') {
            return $location;
        }

        return add_query_arg(
            self::QUERY_ARG,
            ReviewSubmission::fromApproved($comment->comment_approved)->value,
            $permalink,
        ) . self::REVIEWS_ANCHOR;
    }

    private function isProduct(int $postId): bool
    {
        return $postId > 0 && get_post_type($postId) === self::PRODUCT_POST_TYPE;
    }

    private function isHoneypotFilled(): bool
    {
        $value = $_POST[self::HONEYPOT_FIELD] ?? '';

        return !is_string($value) || $value !== '';
    }
}
