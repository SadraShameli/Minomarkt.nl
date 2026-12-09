<?php

declare(strict_types=1);

namespace App\Core\Http;

use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class NonceAjax extends AbstractAjaxHandler
{
    public const ACTION = 'mino_nonce';

    public function boot(): void
    {
        add_action('wp_ajax_' . self::ACTION, [$this, 'handle']);
        add_action('wp_ajax_nopriv_' . self::ACTION, [$this, 'handle']);
    }

    public function handle(): void
    {
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::AjaxNonce, ClientAddress::forRateLimiting())) {
            $this->fail('rate_limited', 429);
        }

        wp_send_json(['ok' => true, 'nonce' => wp_create_nonce('wp_rest')]);
    }
}
