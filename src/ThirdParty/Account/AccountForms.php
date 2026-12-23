<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Config\ShopSwitch;

final class AccountForms implements Bootable
{
    private const int REGISTRATION_PRIORITY = 20;

    private const int BEFORE_WOOCOMMERCE = 19;

    private const int AFTER_WOOCOMMERCE_SCRIPTS = 100;

    public function boot(): void
    {
        add_filter('pre_option_woocommerce_registration_generate_username', static fn (): string => ShopSwitch::On->value);
        add_filter('option_users_can_register', '__return_false');
        remove_action('wp_loaded', [\WC_Form_Handler::class, 'process_registration'], self::REGISTRATION_PRIORITY);
        add_action('wp_loaded', [$this, 'explainExpired'], self::BEFORE_WOOCOMMERCE);
        add_action('wp_enqueue_scripts', [$this, 'keepFocusOnField'], self::AFTER_WOOCOMMERCE_SCRIPTS);
    }

    public function keepFocusOnField(): void
    {
        wp_dequeue_script('wc-account-i18n');
    }

    public function explainExpired(): void
    {
        if (isset($_POST['login'], $_POST['username'], $_POST['password'])) {
            AccountFormGuard::isFresh('woocommerce-login', 'woocommerce-login-nonce');
        } elseif (isset($_POST['reset_key'], $_POST['password_1'])) {
            AccountFormGuard::isFresh('reset_password', 'woocommerce-reset-password-nonce');
        }
    }
}
