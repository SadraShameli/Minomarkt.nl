<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Feedback\FormReply;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\PasswordFormContext;
use App\Helpers\Toast;
use App\ThirdParty\Account\View\AuthField;
use App\ThirdParty\Account\View\PasswordFormMode;
use Timber\Timber;

final class LostPasswordGuard implements Bootable
{
    private const int GUARD_PRIORITY = 5;

    private bool $isRequested = false;

    public function boot(): void
    {
        add_action('wp_loaded', [$this, 'claimRequest'], 15);
        add_action('template_redirect', [$this, 'handleRequest'], 5);
        add_action('lostpassword_post', [$this, 'guardCoreRequest'], self::GUARD_PRIORITY, 2);
    }

    public function claimRequest(): void
    {
        $this->isRequested = isset($_POST['wc_reset_password'], $_POST['user_login']) && is_string($_POST['user_login']);
        if ($this->isRequested) {
            unset($_POST['wc_reset_password']);
        }
    }

    public function handleRequest(): void
    {
        if (!$this->isRequested || !AccountFormGuard::isFresh('lost_password', 'woocommerce-lost-password-nonce')) {
            return;
        }

        $identifier = sanitize_user((string) wp_unslash($_POST['user_login']));
        if ($identifier === '') {
            wc_add_notice(sprintf(__('%s is een verplicht veld.', 'minomarkt'), __('E-mailadres of gebruikersnaam', 'minomarkt')), 'error', ['id' => AuthField::Identifier->value]);
            $this->refuse();

            return;
        }
        if ($this->isRateLimited($identifier)) {
            $this->refuse(RateLimitScope::LostPasswordIp->message());

            return;
        }

        if (AccountMailBudget::isSpent()) {
            $this->refuse(RateLimitScope::AccountMailTotal->message());

            return;
        }

        if ($this->accountExists($identifier)) {
            $this->deferRetrieval();
        }

        $url = add_query_arg('reset-link-sent', 'true', wc_get_account_endpoint_url('lost-password'));
        if (FormReply::isAwaited()) {
            FormReply::sent($this->piece(PasswordFormMode::Confirmation), $url)->send();
        }
        wp_safe_redirect($url, 303);
        exit;
    }

    private function refuse(string $message = ''): void
    {
        if (FormReply::isAwaited()) {
            FormReply::rejected($this->piece(PasswordFormMode::Request), $message !== '' ? Toast::error($message) : null)->send();
        }
        if ($message !== '') {
            wc_add_notice($message, 'error');
        }
    }

    private function piece(PasswordFormMode $mode): string
    {
        return (string) Timber::compile('woocommerce/myaccount/lost-password.twig', [...PasswordFormContext::build($mode), 'piece' => 'auth']);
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
        remove_action('lostpassword_post', [$this, 'guardCoreRequest'], self::GUARD_PRIORITY);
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
