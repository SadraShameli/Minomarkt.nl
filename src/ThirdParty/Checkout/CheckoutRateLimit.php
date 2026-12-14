<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class CheckoutRateLimit implements Bootable
{
    public function boot(): void
    {
        add_action('woocommerce_after_checkout_validation', [$this, 'guard'], 999, 2);
    }

    /**
     * @param array<string, mixed> $data
     */
    public function guard(array $data, \WP_Error $errors): void
    {
        if ($errors->has_errors() || wc_notice_count('error') > 0) {
            return;
        }

        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::CheckoutSubmit, ClientAddress::forRateLimiting())) {
            $errors->add('mino_checkout_rate_limit', RateLimitScope::CheckoutSubmit->message(), CheckoutRejection::RateLimited->noticeData());
        }
    }
}
