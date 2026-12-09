<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

enum PasswordFormMode: string
{
    case Request = 'request';
    case Reset = 'reset';
    case Confirmation = 'confirmation';

    public function templatePath(): string
    {
        return match ($this) {
            self::Request => 'myaccount/form-lost-password.php',
            self::Reset => 'myaccount/form-reset-password.php',
            self::Confirmation => 'myaccount/lost-password-confirmation.php',
        };
    }

    public function nonceField(): string
    {
        $action = match ($this) {
            self::Request => 'lost_password',
            self::Reset => 'reset_password',
            self::Confirmation => null,
        };

        return $action === null ? '' : wp_nonce_field($action, 'woocommerce-' . str_replace('_', '-', $action) . '-nonce', true, false);
    }
}
