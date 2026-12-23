<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;

final class AccountForms implements Bootable
{
    private const int REGISTRATION_PRIORITY = 20;

    private const int BEFORE_SAVING_DETAILS = 9;

    public function boot(): void
    {
        add_filter('pre_option_woocommerce_registration_generate_username', static fn (): string => 'yes');
        add_filter('option_users_can_register', '__return_false');
        remove_action('wp_loaded', [\WC_Form_Handler::class, 'process_registration'], self::REGISTRATION_PRIORITY);
        add_action('template_redirect', [$this, 'ignoreUnchangedPassword'], self::BEFORE_SAVING_DETAILS);
    }

    public function ignoreUnchangedPassword(): void
    {
        if (empty($_POST['password_1']) && empty($_POST['password_2'])) {
            unset($_POST['password_current']);
        }
    }
}
