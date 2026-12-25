<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Feedback\FormReply;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Customer\StaffAccount;
use App\Helpers\PasswordFormContext;
use App\Helpers\Toast;
use App\ThirdParty\Account\View\AuthField;
use App\ThirdParty\Account\View\PasswordFormMode;
use Timber\Timber;

final class LostPasswordGuard implements Bootable
{
    private const int GUARD_PRIORITY = 5;

    private const string INVALID_LINK = 'This key is invalid or has already been used. Please reset your password again if needed.';

    private bool $isRequested = false;

    public function boot(): void
    {
        add_action('wp_loaded', [$this, 'claimRequest'], 15);
        add_action('template_redirect', [$this, 'handleRequest'], 5);
        add_action('lostpassword_post', [$this, 'guardCoreRequest'], self::GUARD_PRIORITY, 2);
        add_filter('gettext_woocommerce', [$this, 'explainInvalidLink'], 10, 2);
    }

    public function explainInvalidLink(string $translation, string $original): string
    {
        return $original === self::INVALID_LINK ? __('Deze link is ongeldig of al gebruikt. Vraag een nieuwe aan.', 'minomarkt') : $translation;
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

        $user = $this->accountFor($identifier);
        if (AccountMailBudget::isSpent()) {
            if ($this->isStaffWithMail($user)) {
                $this->deferRetrieval(self::mailShopLink(...));
            }
            $this->refuse(self::spentMessage());

            return;
        }

        if ($user !== null) {
            $this->deferRetrieval(self::mailShopLink(...));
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

            return;
        }
        if ($identifier === '' || !AccountMailBudget::isSpent()) {
            return;
        }

        $user = $userData instanceof \WP_User ? $userData : null;
        if ($user !== null && $this->isStaffWithMail($user)) {
            $this->deferRetrieval(static function () use ($user): void {
                retrieve_password($user->user_login);
            });
        }
        $errors->add('mino_account_mail_total', self::spentMessage());
    }

    private function isRateLimited(string $identifier): bool
    {
        return FixedWindowLimiter::tooManyRequests(RateLimitScope::LostPasswordIp, ClientAddress::forRateLimiting())
            || FixedWindowLimiter::tooManyRequests(RateLimitScope::LostPasswordIdentifier, strtolower($identifier));
    }

    private function isStaffWithMail(?\WP_User $user): bool
    {
        return $user !== null && StaffAccount::is($user) && !AccountMailBudget::isPasswordMailSpent($user);
    }

    private static function spentMessage(): string
    {
        return __('We kunnen vandaag bijna geen e-mails voor accounts versturen. Komt er geen e-mail, probeer het dan morgen opnieuw.', 'minomarkt');
    }

    private static function mailShopLink(): void
    {
        if (class_exists(\WC_Shortcode_My_Account::class)) {
            \WC_Shortcode_My_Account::retrieve_password();
        }
    }

    /**
     * @param \Closure(): void $send
     */
    private function deferRetrieval(\Closure $send): void
    {
        remove_action('lostpassword_post', [$this, 'guardCoreRequest'], self::GUARD_PRIORITY);
        add_action('shutdown', static function () use ($send): void {
            self::finishResponse();
            $send();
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

    private function accountFor(string $identifier): ?\WP_User
    {
        $user = get_user_by('login', $identifier);
        if (!$user instanceof \WP_User && is_email($identifier) !== false) {
            $user = get_user_by('email', $identifier);
        }

        return $user instanceof \WP_User ? $user : null;
    }
}
