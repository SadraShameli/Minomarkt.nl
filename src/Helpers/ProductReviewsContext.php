<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Core\Config\ShopSwitch;
use App\Forms\FormConfirmation;
use App\Pages\Drawing;
use App\Product\ProductRating;
use App\Product\ProductReview;
use App\Product\ProductReviewQuery;
use App\ThirdParty\Woo\Reviews\ProductReviewForm;
use App\ThirdParty\Woo\Reviews\ReviewSubmission;
use App\ThirdParty\Woo\Reviews\SubmittedReview;

final class ProductReviewsContext
{
    private const LIST_LIMIT = 20;

    /**
     * @return array{
     *     summary: array{average: float, averageLabel: string, ratingCount: int, reviewCount: int, stars: int, hasRatings: bool, showOnCard: bool},
     *     reviews: list<array{id: int, author: string, rating: int, body: string, dateLabel: string, dateIso: string, verified: bool}>,
     *     showVerifiedLabel: bool,
     *     googleReviewUrl: string,
     *     form: array{isOpen: bool, field: string, entered: array{rating: int, comment: string, author: string, email: string}|null, errors: array<string, string>, postId: int, isLoggedIn: bool, userName: string, honeypotName: string, submission: FormConfirmation|null, privacyUrl: string}
     * }
     */
    public static function build(\WC_Product $product): array
    {
        $productId = (int) $product->get_id();
        $reviewOptions = OptionsRepository::instance()->reviews();

        return [
            'summary' => ProductRating::fromProduct($product)->toArray(),
            'reviews' => array_map(
                static fn (ProductReview $review): array => $review->toArray(),
                ProductReviewQuery::latestApproved($productId, self::LIST_LIMIT),
            ),
            'showVerifiedLabel' => ShopSwitch::isOn('woocommerce_review_rating_verification_label'),
            'googleReviewUrl' => $reviewOptions->googleReviewUrl(),
            'form' => self::form($productId),
        ];
    }

    /**
     * @return array{isOpen: bool, field: string, entered: array{rating: int, comment: string, author: string, email: string}|null, errors: array<string, string>, postId: int, isLoggedIn: bool, userName: string, honeypotName: string, submission: FormConfirmation|null, privacyUrl: string}
     */
    private static function form(int $productId): array
    {
        $isLoggedIn = is_user_logged_in();

        return [
            'isOpen' => comments_open($productId),
            'field' => ProductReviewForm::FORM_FIELD,
            'entered' => SubmittedReview::refused()?->entered(),
            'errors' => SubmittedReview::refused()?->errors() ?? [],
            'postId' => $productId,
            'isLoggedIn' => $isLoggedIn,
            'userName' => $isLoggedIn ? self::displayName(wp_get_current_user()) : '',
            'honeypotName' => ProductReviewForm::HONEYPOT_FIELD,
            'submission' => self::submission(),
            'privacyUrl' => get_privacy_policy_url(),
        ];
    }

    private static function displayName(\WP_User $user): string
    {
        if ($user->display_name !== '') {
            return (string) $user->display_name;
        }

        return (string) $user->user_login;
    }

    private static function submission(): ?FormConfirmation
    {
        $raw = $_GET[ProductReviewForm::QUERY_ARG] ?? null;
        if (!is_string($raw)) {
            return null;
        }

        $submission = ReviewSubmission::tryFrom(sanitize_key(wp_unslash($raw)));

        return $submission !== null ? new FormConfirmation($submission->message(), drawing: Drawing::ReviewDone) : null;
    }
}
