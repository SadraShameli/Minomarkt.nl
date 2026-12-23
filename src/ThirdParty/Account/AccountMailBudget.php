<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class AccountMailBudget implements Bootable
{
    private const string EVERYBODY = 'all';

    private static bool $isPaused = false;

    public function boot(): void
    {
        add_filter('allow_password_reset', [$this, 'allowPasswordMail'], PHP_INT_MAX);
        add_action('retrieve_password_key', [$this, 'countPasswordMail']);
        add_action('woocommerce_created_customer_notification', [$this, 'limitWelcomeMail'], 1);
        foreach (['send_email_change_email', 'send_password_change_email'] as $notice) {
            add_filter($notice, static fn (bool $isWanted): bool => $isWanted && self::spend());
        }
        add_filter('woocommerce_disable_password_change_notification', static fn (bool $isDisabled): bool => $isDisabled || !self::spend());
    }

    public static function isSpent(): bool
    {
        return FixedWindowLimiter::isLimited(RateLimitScope::AccountMailTotal, self::EVERYBODY);
    }

    public static function spend(): bool
    {
        if (!FixedWindowLimiter::tooManyRequests(RateLimitScope::AccountMailTotal, self::EVERYBODY)) {
            return true;
        }
        error_log('[Mino account] daily total of account mails reached, mail not sent');

        return false;
    }

    /**
     * @template T
     * @param \Closure(): T $work
     * @return T
     */
    public static function withoutMail(\Closure $work): mixed
    {
        self::$isPaused = true;
        try {
            return $work();
        } finally {
            self::$isPaused = false;
        }
    }

    public function allowPasswordMail(bool|\WP_Error $isAllowed): bool|\WP_Error
    {
        return $isAllowed === true && !self::$isPaused && self::isSpent()
            ? new \WP_Error('mino_account_mail_total', RateLimitScope::AccountMailTotal->message())
            : $isAllowed;
    }

    public function countPasswordMail(): void
    {
        if (!self::$isPaused) {
            self::spend();
        }
    }

    public function limitWelcomeMail(): void
    {
        if (self::isSpent()) {
            remove_action('woocommerce_created_customer_notification', [WC()->mailer(), 'customer_new_account']);
        }
    }
}
