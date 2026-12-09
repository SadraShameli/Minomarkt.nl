<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

use App\Core\Config\Section\ReviewOptions;
use App\Customer\EmailOptOutList;
use App\Customer\MarketingChannel;
use App\Order\Order;
use App\Order\OrderMeta;
use App\Order\OrderQuery;
use App\Order\OrderStatus;

final class ReviewRequestEligibility
{
    public static function skipReason(\WC_Order $order, ReviewOptions $options, \DateTimeImmutable $now): ?ReviewRequestOutcome
    {
        if ($order->get_status() !== OrderStatus::PICKED_UP->value) {
            return ReviewRequestOutcome::NotPickedUp;
        }

        $email = is_email((string) $order->get_billing_email());
        if ($email === false) {
            return ReviewRequestOutcome::NoEmail;
        }

        if (Order::from($order)->isBulkClosed()) {
            return ReviewRequestOutcome::BulkClosed;
        }

        if (!self::hasEmailSoftOptIn($order)) {
            return ReviewRequestOutcome::NoConsent;
        }

        if (EmailOptOutList::contains($email)) {
            return ReviewRequestOutcome::OptedOut;
        }

        if (ReviewableProducts::forOrder($order) === [] && $options->googleReviewUrl() === '') {
            return ReviewRequestOutcome::NothingToAsk;
        }

        $cooldownDays = $options->requestCooldownDays();
        if ($cooldownDays > 0 && OrderQuery::reviewRequestSentSince($email, $now->modify('-' . $cooldownDays . ' days'))) {
            return ReviewRequestOutcome::RecentlyAsked;
        }

        return null;
    }

    private static function hasEmailSoftOptIn(\WC_Order $order): bool
    {
        if ((string) $order->get_meta(OrderMeta::MARKETING_NOTICE_SHOWN_AT->value) === '') {
            return false;
        }

        $raw = $order->get_meta(OrderMeta::MARKETING_OBJECTIONS->value);
        $objections = is_array($raw) ? $raw : explode(',', (string) $raw);
        foreach ($objections as $objection) {
            if (is_string($objection) && MarketingChannel::tryFrom(trim($objection)) === MarketingChannel::Email) {
                return false;
            }
        }

        return true;
    }
}
