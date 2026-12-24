<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\Core\Bootable;
use App\Core\Config\ShopSwitch;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Customer\Identity\VerifiedCustomerIdentity;
use App\ThirdParty\Account\FederatedCustomerRegistration;

final class CustomerAccounts implements Bootable
{
    public function __construct(private readonly FederatedCustomerRegistration $registration)
    {
    }

    public function boot(): void
    {
        add_filter('nsl_is_register_allowed', [$this, 'registrationAllowed'], 20, 2);
        add_filter('nsl_register_external_insert_user', [$this, 'register'], 10, 2);
        add_action('google_login_action_before', [$this, 'guardRateLimit']);
        add_action('nsl_before_wp_login', 'wc_load_cart');
        add_action('nsl_google_login', 'wc_set_customer_auth_cookie');
    }

    public function guardRateLimit(): void
    {
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::GoogleSignInIp, ClientAddress::forRateLimiting())) {
            \NSL\Notices::addError(RateLimitScope::GoogleSignInIp->message());
            wp_safe_redirect(add_query_arg(RequestParameter::Notice->value, 1, wc_get_page_permalink('myaccount')));
            exit;
        }
    }

    public function registrationAllowed(bool $allowed, \NextendSocialProvider $provider): bool
    {
        if ($provider->getId() !== Provider::Google->value) {
            return $allowed;
        }
        $redirect = \NSL\Persistent\Persistent::get(PersistentKey::Redirect->value);
        $checkout = is_string($redirect) && wp_parse_url($redirect, PHP_URL_PATH) === wp_parse_url(wc_get_checkout_url(), PHP_URL_PATH);

        return (ShopSwitch::isOn('woocommerce_enable_myaccount_registration')
                || ($checkout && ShopSwitch::isOn('woocommerce_enable_signup_and_login_from_checkout')))
            && !FixedWindowLimiter::tooManyRequests(RateLimitScope::RegisterIp, ClientAddress::forRateLimiting());
    }

    /**
     * @param array{isExternalInsertUser: bool, error: bool|\WP_Error} $status
     * @return array{isExternalInsertUser: bool, error: bool|\WP_Error}
     */
    public function register(array $status, \NextendSocialUser $socialUser): array
    {
        if ($status['isExternalInsertUser'] || $socialUser->getProvider()->getId() !== Provider::Google->value) {
            return $status;
        }
        $email = UserField::Email->read($socialUser);
        if (!is_email($email) || !$socialUser->getProvider()->getProviderEmailVerificationStatus()) {
            return (new RegistrationResult(new \WP_Error('mino_social_email', __('Google heeft geen geverifieerd e-mailadres doorgegeven.', 'minomarkt'))))->toArray();
        }
        $complete = [$socialUser, 'registerComplete'];
        $login = [$socialUser, 'doAutoLogin'];
        $completePriority = has_action('user_register', $complete);
        $loginPriority = has_action('user_register', $login);
        if ($completePriority === false || $loginPriority === false) {
            return (new RegistrationResult(new \WP_Error('mino_social_registration', __('Het klantaccount kon niet worden aangemaakt.', 'minomarkt'))))->toArray();
        }
        remove_action('user_register', $complete, $completePriority);
        remove_action('user_register', $login, $loginPriority);
        $notificationPriority = has_action('register_new_user', 'wp_send_new_user_notifications');
        if ($notificationPriority !== false) {
            remove_action('register_new_user', 'wp_send_new_user_notifications', $notificationPriority);
        }
        try {
            $id = $this->registration->create(new VerifiedCustomerIdentity(
                $email,
                UserField::GivenName->read($socialUser),
                UserField::FamilyName->read($socialUser),
            ));
            if ($id instanceof \WP_Error) {
                return (new RegistrationResult($id))->toArray();
            }
            $socialUser->registerComplete($id);
            $socialUser->doAutoLogin($id);

            return (new RegistrationResult())->toArray();
        } finally {
            if ($notificationPriority !== false) {
                add_action('register_new_user', 'wp_send_new_user_notifications', $notificationPriority);
            }
        }
    }
}
