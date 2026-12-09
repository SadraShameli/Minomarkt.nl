<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class LostPasswordGuard implements Bootable
{
    public function boot(): void
    {
        add_action('wp_loaded', [$this, 'guardRequest'], 15);
        add_action('lostpassword_post', [$this, 'guardCoreRequest'], 5, 2);
    }

    public function guardRequest(): void
    {
        if (!isset($_POST['wc_reset_password'], $_POST['user_login']) || !is_string($_POST['user_login'])) {
            return;
        }

        $nonceValue = (string) ($_REQUEST['woocommerce-lost-password-nonce'] ?? $_REQUEST['_wpnonce'] ?? '');
        if (!wp_verify_nonce($nonceValue, 'lost_password')) {
            return;
        }

        $identifier = sanitize_user((string) wp_unslash($_POST['user_login']));
        if ($identifier === '') {
            return;
        }

        unset($_POST['wc_reset_password']);

        if ($this->isRateLimited($identifier)) {
            wc_add_notice(RateLimitScope::LostPasswordIp->message(), 'error');
            return;
        }

        if ($this->accountExists($identifier)) {
            $this->deferRetrieval();
        }

        wp_safe_redirect(add_query_arg('reset-link-sent', 'true', wc_get_account_endpoint_url('lost-password')));
        exit;
    }

    public function guardCoreRequest(\WP_Error $errors, \WP_User|false $userData): void
    {
        $identifier = isset($_POST['user_login']) && is_string($_POST['user_login'])
            ? sanitize_user((string) wp_unslash($_POST['user_login']))
            : '';

        if ($identifier !== '' && $this->isRateLimited($identifier)) {
            $errors->add('mino_lost_password_locked', RateLimitScope::LostPasswordIp->message());
        }
    }

    private function isRateLimited(string $identifier): bool
    {
        return FixedWindowLimiter::tooManyRequests(RateLimitScope::LostPasswordIp, ClientAddress::forRateLimiting())
            || FixedWindowLimiter::tooManyRequests(RateLimitScope::LostPasswordIdentifier, strtolower($identifier));
    }

    private function deferRetrieval(): void
    {
        add_action('shutdown', static function (): void {
            self::finishResponse();
            if (class_exists(\WC_Shortcode_My_Account::class)) {
                \WC_Shortcode_My_Account::retrieve_password();
            }
        });
    }

    private static function finishResponse(): void
    {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
    }

    private function accountExists(string $identifier): bool
    {
        if (get_user_by('login', $identifier) instanceof \WP_User) {
            return true;
        }

        return is_email($identifier) !== false && get_user_by('email', $identifier) instanceof \WP_User;
    }
}
