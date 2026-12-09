<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class AccountForms implements Bootable
{
    public function __construct(private readonly FederatedCustomerRegistration $registration)
    {
    }

    public function boot(): void
    {
        add_filter('pre_option_woocommerce_registration_generate_password', static fn (): string => 'no');
        add_filter('pre_option_woocommerce_registration_generate_username', static fn (): string => 'yes');
        add_filter('option_users_can_register', '__return_false');
        add_action('woocommerce_register_post', [$this, 'validateConfirmPassword'], 10, 3);
        add_filter('woocommerce_process_registration_errors', [$this, 'guardRegistration'], 10, 4);
    }

    public function validateConfirmPassword(string $username, string $email, \WP_Error $errors): void
    {
        if ($this->registration->isActiveFor($email)) {
            return;
        }

        $password = isset($_POST['password']) ? (string) wp_unslash($_POST['password']) : '';
        $confirm = isset($_POST['confirm_password']) ? (string) wp_unslash($_POST['confirm_password']) : '';

        if ($password === '' || $confirm === '') {
            $errors->add('confirm_password_missing', __('Vul je wachtwoord twee keer in.', 'minomarkt'));
            return;
        }

        if ($password !== $confirm) {
            $errors->add('confirm_password_mismatch', __('De wachtwoorden komen niet overeen.', 'minomarkt'));
        }
    }

    public function guardRegistration(\WP_Error $errors, string $username, string $password, string $email): \WP_Error
    {
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::RegisterIp, ClientAddress::forRateLimiting())) {
            $errors->add('mino_register_locked', RateLimitScope::RegisterIp->message());
            return $errors;
        }

        $email = sanitize_email($email);
        if ($email !== '' && email_exists($email)) {
            $errors->add('mino_register_email_exists', $this->emailExistsMessage());
        }

        return $errors;
    }

    private function emailExistsMessage(): string
    {
        return __('Dit e-mailadres kan niet worden gebruikt. Heb je al een account? Log in of vraag een nieuw wachtwoord aan via "Wachtwoord vergeten".', 'minomarkt');
    }
}
