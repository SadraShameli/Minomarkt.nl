<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\Account\MagicLinkReturn;
use App\ThirdParty\Account\View\AuthField;

final class AccountLoginContext
{
    private const string PASSWORD_FIELD = 'wachtwoord';

    /**
     * @return array{account: array{isAuthenticated: false}, loginUrl: string, passwordUrl: string, linkSent: bool, loginNotices: string, passwordNotices: string, invalidField: string, enteredUsername: string, socialLoginButtons: string, magicLinkForm: array{actionUrl: string, nonceField: string, returnTo: string}, afterLoginForm: string, returnField: string, returnTo: string, loginExpanded: bool, showPoints: bool}
     */
    public static function build(): array
    {
        $return = MagicLinkReturn::fromRequest();
        $triedPassword = isset($_POST['login']);
        $invalidField = AuthField::rejected();
        $notices = WcNotices::withoutEmptyWrapper(AccountHook::BeforeLogin->render());

        return [
            'account' => ['isAuthenticated' => false],
            'loginUrl' => $return->accountUrl(),
            'passwordUrl' => add_query_arg(self::PASSWORD_FIELD, '1', $return->accountUrl()),
            'linkSent' => !empty($_GET[MagicLink::SENT_PARAM]),
            'loginNotices' => $triedPassword ? '' : $notices,
            'passwordNotices' => $triedPassword ? $notices : '',
            'invalidField' => $invalidField->value ?? '',
            'enteredUsername' => self::enteredUsername(),
            'socialLoginButtons' => AccountHook::PasswordlessLogin->render(),
            'magicLinkForm' => MagicLink::requestFormContext($return),
            'afterLoginForm' => AccountHook::AfterLogin->render(),
            'returnField' => MagicLinkReturn::REQUEST_FIELD,
            'returnTo' => $return === MagicLinkReturn::Dashboard ? '' : $return->value,
            'loginExpanded' => $triedPassword || isset($_GET['password-reset']) || isset($_GET[self::PASSWORD_FIELD]),
            'showPoints' => OptionsRepository::instance()->loyalty()->isEnabled(),
        ];
    }

    private static function enteredUsername(): string
    {
        $value = $_POST['username'] ?? '';

        return is_string($value) ? sanitize_text_field(wp_unslash($value)) : '';
    }
}
