<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\Reviews;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\ReviewOptions;
use App\Order\OrderQuery;
use App\ThirdParty\Notifications\Emails\ReviewRequestEmail;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestEligibility;
use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOutcome;

final readonly class ReviewStatusQuery
{
    public const MAX_AGE_DAYS = 7;

    /** @var list<string> */
    private const array REVIEW_COMMENT_TYPES = ['review', 'comment'];

    private const HOLD_STATUS = 'hold';

    private const PRODUCT_POST_TYPE = 'product';

    /**
     * @return array<int, \WC_Order>
     */
    public static function due(ReviewOptions $options, \DateTimeImmutable $now): array
    {
        $from = $now->modify('-' . self::MAX_AGE_DAYS . ' days');
        $until = $now->modify('-' . $options->requestDelayHours() . ' hours');

        return $until > $from ? OrderQuery::awaitingReviewRequest($from, $until) : [];
    }

    public function todaysCounts(?\DateTimeImmutable $now = null): ReviewStatus
    {
        $now ??= new \DateTimeImmutable('now', wp_timezone());
        $options = OptionsRepository::instance()->reviews();
        $today = $now->setTime(0, 0);
        $tomorrow = $today->modify('+1 day');
        $due = self::due($options, $now);

        $eligible = 0;
        $counts = [];
        foreach ($due as $order) {
            $outcome = ReviewRequestEligibility::skipReason($order, $options, $now);
            if ($outcome === null) {
                $eligible++;
                continue;
            }

            $counts[$outcome->value] = ($counts[$outcome->value] ?? 0) + 1;
        }

        $tallies = [];
        foreach (ReviewRequestOutcome::cases() as $outcome) {
            if (isset($counts[$outcome->value])) {
                $tallies[] = new ReviewOutcomeTally($outcome, $counts[$outcome->value]);
            }
        }

        return new ReviewStatus(
            sentToday: OrderQuery::reviewRequestsSentBetween($today, $tomorrow),
            sentThisWeek: OrderQuery::reviewRequestsSentBetween($today->modify('-' . (self::MAX_AGE_DAYS - 1) . ' days'), $tomorrow),
            eligible: $eligible,
            skipped: $tallies,
            awaitingModeration: $this->awaitingModeration(),
            emailEnabled: $this->emailEnabled(),
        );
    }

    private function awaitingModeration(): int
    {
        $count = get_comments([
            'type__in' => self::REVIEW_COMMENT_TYPES,
            'status' => self::HOLD_STATUS,
            'post_type' => self::PRODUCT_POST_TYPE,
            'count' => true,
        ]);

        return is_int($count) ? $count : 0;
    }

    private function emailEnabled(): bool
    {
        foreach (\WC()->mailer()->get_emails() as $email) {
            if ($email instanceof ReviewRequestEmail) {
                return $email->is_enabled();
            }
        }

        return false;
    }
}
