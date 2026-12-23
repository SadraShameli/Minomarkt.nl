<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\Reviews;

use App\Core\Bootable;
use App\Core\Feedback\FormReply;
use App\Core\Feedback\ToastQueue;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\ProductReviewsContext;
use App\Helpers\Toast;
use Timber\Timber;

final class ProductReviewForm implements Bootable
{
    public const HONEYPOT_FIELD = 'mino_hp';

    public const QUERY_ARG = 'mino_review';

    public const string FORM_FIELD = 'mino_review_form';

    private const PRODUCT_POST_TYPE = 'product';

    private const MODERATOR_CAPABILITY = 'moderate_comments';

    private const STATUS_SPAM = 'spam';

    private const STATUS_TRASH = 'trash';

    private const STATUS_PENDING = 0;

    private const REVIEWS_ANCHOR = '#reviews';

    public function __construct(private readonly ToastQueue $toasts)
    {
    }

    public function boot(): void
    {
        add_filter('request', [$this, 'keepProductQuery']);
        add_action('template_redirect', [$this, 'handle'], 5);
        add_action('pre_comment_on_post', [$this, 'guardSubmission']);
        add_filter('pre_comment_approved', [$this, 'moderate'], 20, 2);
        add_filter('comment_post_redirect', [$this, 'redirectToReviews'], 10, 2);
        add_filter('duplicate_comment_id', [$this, 'allowRepeatReviews'], 10, 2);
    }

    /**
     * @param array<string, mixed> $query
     * @return array<string, mixed>
     */
    public function keepProductQuery(array $query): array
    {
        return empty($_POST[self::FORM_FIELD]) ? $query : array_diff_key($query, ['author' => true]);
    }

    public function handle(): void
    {
        $product = is_product() && !empty($_POST[self::FORM_FIELD]) ? wc_get_product(get_queried_object_id()) : null;
        if (!$product instanceof \WC_Product) {
            return;
        }

        nocache_headers();
        $review = SubmittedReview::fromPost();
        $message = $review->errors() === [] ? $this->save($product->get_id()) : '';
        if ($message !== null) {
            $review->refuse();
            $toast = $message !== '' ? Toast::error($message) : null;
            if (FormReply::isAwaited()) {
                FormReply::rejected($this->piece($product), $toast)->send();
            }
            if ($toast !== null) {
                $this->toasts->add($toast);
            }

            return;
        }

        if (FormReply::isAwaited()) {
            $_GET[self::QUERY_ARG] = ReviewSubmission::Pending->value;
            FormReply::sent($this->piece($product))->send();
        }
        wp_safe_redirect($this->reviewsUrl($product->get_id(), ReviewSubmission::Pending), 303);
        exit;
    }

    private function save(int $productId): ?string
    {
        if (!current_user_can(self::MODERATOR_CAPABILITY) && FixedWindowLimiter::tooManyRequests(RateLimitScope::ProductReview, ClientAddress::forRateLimiting())) {
            return RateLimitScope::ProductReview->message();
        }

        remove_action('pre_comment_on_post', [$this, 'guardSubmission']);
        $_POST['comment_post_ID'] = (string) $productId;
        $comment = wp_handle_comment_submission(wp_unslash($_POST));
        if ($comment instanceof \WP_Error) {
            $message = html_entity_decode(wp_strip_all_tags($comment->get_error_message()), ENT_QUOTES | ENT_HTML5, 'UTF-8');

            return $message !== '' ? $message : __('Er ging iets mis. Probeer het opnieuw.', 'minomarkt');
        }
        do_action('set_comment_cookies', $comment, wp_get_current_user(), false);

        return null;
    }

    private function piece(\WC_Product $product): string
    {
        return (string) Timber::compile('product/review-place.twig', ['form' => ProductReviewsContext::build($product)['form']]);
    }

    private function reviewsUrl(int $productId, ReviewSubmission $submission): string
    {
        return add_query_arg(self::QUERY_ARG, $submission->value, (string) get_permalink($productId)) . self::REVIEWS_ANCHOR;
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

        return $this->reviewsUrl($postId, ReviewSubmission::fromApproved($comment->comment_approved));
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
