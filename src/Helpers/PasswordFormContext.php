<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Account\View\AuthField;
use App\ThirdParty\Account\View\PasswordFormMode;

final class PasswordFormContext
{
    /** @return array{mode: string, resetLinkSent: bool, resetKey: string, resetLogin: string, resetUsername: string, loginUrl: string, nonceField: string, invalidField: string, rejection: string, identifierError: string, enteredIdentifier: string, showPoints: bool} */
    public static function build(PasswordFormMode $mode, #[\SensitiveParameter] string $key = '', string $login = ''): array
    {
        $errors = WcNotices::takeFieldErrors(static fn (WcNoticeError $error): string => $error->field);
        $invalidField = AuthField::rejected();

        return [
            'mode' => $mode->value,
            'resetLinkSent' => $mode === PasswordFormMode::Confirmation,
            'resetKey' => $key,
            'resetLogin' => $login,
            'resetUsername' => self::username($login),
            'loginUrl' => (string) wc_get_page_permalink('myaccount'),
            'nonceField' => $mode->nonceField(),
            'invalidField' => $invalidField->value ?? '',
            'rejection' => $invalidField?->takeError() ?? '',
            'identifierError' => $errors[AuthField::Identifier->value] ?? '',
            'enteredIdentifier' => self::enteredIdentifier(),
            'showPoints' => OptionsRepository::instance()->loyalty()->isEnabled(),
        ];
    }

    private static function enteredIdentifier(): string
    {
        $value = $_POST[AuthField::Identifier->value] ?? '';

        return is_string($value) ? sanitize_text_field(wp_unslash($value)) : '';
    }

    private static function username(string $login): string
    {
        $user = $login === '' ? false : get_user_by('login', $login);

        return $user instanceof \WP_User ? $user->user_email : $login;
    }
}
