<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Account\View\PasswordFormMode;

final class PasswordFormContext
{
    /** @return array{mode: string, standalone: bool, resetLinkSent: bool, resetKey: string, resetLogin: string, loginUrl: string, nonceField: string, notices: string} */
    public static function build(PasswordFormMode $mode, #[\SensitiveParameter] string $key = '', string $login = ''): array
    {
        return [
            'mode' => $mode->value,
            'standalone' => is_account_page(),
            'resetLinkSent' => $mode === PasswordFormMode::Confirmation,
            'resetKey' => $key,
            'resetLogin' => $login,
            'loginUrl' => (string) wc_get_page_permalink('myaccount'),
            'nonceField' => $mode->nonceField(),
            'notices' => WcNotices::render(),
        ];
    }
}
