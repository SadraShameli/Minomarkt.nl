<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Account\View\AuthField;
use App\ThirdParty\Account\View\PasswordFormMode;

final class PasswordFormContext
{
    /** @return array{mode: string, resetLinkSent: bool, resetKey: string, resetLogin: string, resetUsername: string, loginUrl: string, nonceField: string, loginNotices: string, invalidField: string, showPoints: bool} */
    public static function build(PasswordFormMode $mode, #[\SensitiveParameter] string $key = '', string $login = ''): array
    {
        $invalidField = AuthField::rejected();

        return [
            'mode' => $mode->value,
            'resetLinkSent' => $mode === PasswordFormMode::Confirmation,
            'resetKey' => $key,
            'resetLogin' => $login,
            'resetUsername' => self::username($login),
            'loginUrl' => (string) wc_get_page_permalink('myaccount'),
            'nonceField' => $mode->nonceField(),
            'loginNotices' => WcNotices::withoutEmptyWrapper(WcNotices::render()),
            'invalidField' => $invalidField->value ?? '',
            'showPoints' => OptionsRepository::instance()->loyalty()->isEnabled(),
        ];
    }

    private static function username(string $login): string
    {
        $user = $login === '' ? false : get_user_by('login', $login);

        return $user instanceof \WP_User ? $user->user_email : $login;
    }
}
