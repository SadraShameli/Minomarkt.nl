<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Core\Config\ShopSwitch;
use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\Account\MagicLinkReturn;
use App\ThirdParty\Account\View\AuthField;

final class AccountLoginContext
{
    public const string USERNAME = 'username';

    private const string PASSWORD_FIELD = 'wachtwoord';

    /**
     * @return array{account: array{isAuthenticated: false}, loginUrl: string, passwordUrl: string, linkSent: bool, beforeLoginForm: string, invalidField: string, rejection: string, usernameError: string, enteredUsername: string, socialLoginButtons: string, magicLinkForm: array{actionUrl: string, nonceField: string, returnTo: string}, afterLoginForm: string, returnField: string, returnTo: string, loginExpanded: bool, createsAccount: bool, showPoints: bool}
     */
    public static function build(): array
    {
        $return = MagicLinkReturn::fromRequest();
        $triedPassword = isset($_POST['login']);
        $errors = WcNotices::takeFieldErrors(static fn (WcNoticeError $error): string => $error->field);
        $invalidField = AuthField::rejected();

        return [
            'account' => ['isAuthenticated' => false],
            'loginUrl' => $return->accountUrl(),
            'passwordUrl' => self::passwordUrl($return),
            'linkSent' => !empty($_GET[MagicLink::SENT_PARAM]),
            'beforeLoginForm' => AccountHook::BeforeLogin->render(),
            'invalidField' => $invalidField->value ?? '',
            'rejection' => $invalidField?->takeError() ?? '',
            'usernameError' => $errors[self::USERNAME] ?? '',
            'enteredUsername' => self::enteredUsername(),
            'socialLoginButtons' => AccountHook::PasswordlessLogin->render(),
            'magicLinkForm' => MagicLink::requestFormContext($return),
            'afterLoginForm' => AccountHook::AfterLogin->render(),
            'returnField' => MagicLinkReturn::REQUEST_FIELD,
            'returnTo' => $return === MagicLinkReturn::Dashboard ? '' : $return->value,
            'loginExpanded' => $triedPassword || isset($_GET['password-reset']) || isset($_GET[self::PASSWORD_FIELD]),
            'createsAccount' => ShopSwitch::isOn('woocommerce_enable_myaccount_registration'),
            'showPoints' => OptionsRepository::instance()->loyalty()->isEnabled(),
        ];
    }

    public static function passwordUrl(MagicLinkReturn $return): string
    {
        return add_query_arg(self::PASSWORD_FIELD, '1', $return->accountUrl());
    }

    private static function enteredUsername(): string
    {
        $value = $_POST[self::USERNAME] ?? '';

        return is_string($value) ? sanitize_text_field(wp_unslash($value)) : '';
    }
}
