<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

enum AccountHook: string
{
    case BeforeLogin = 'woocommerce_before_customer_login_form';
    case PasswordlessLogin = 'mino_passwordless_login';
    case AfterLogin = 'woocommerce_after_login_form';
    case BeforeEditAccount = 'woocommerce_before_edit_account_form';
    case AfterEditAccount = 'woocommerce_after_edit_account_form';

    public function render(): string
    {
        ob_start();
        do_action($this->value);

        return (string) ob_get_clean();
    }
}
