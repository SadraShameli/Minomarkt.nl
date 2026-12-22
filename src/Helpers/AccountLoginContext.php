<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\Account\MagicLinkReturn;
use App\ThirdParty\Account\View\AuthField;
use App\ThirdParty\Account\View\AuthView;

final class AccountLoginContext
{
    /**
     * @return array{account: array{isAuthenticated: false}, loginUrl: string, tabs: list<array{label: string, url: string, isActive: bool}>, isRegistering: bool, linkSent: bool, loginNotices: string, passwordNotices: string, invalidField: string, enteredUsername: string, enteredEmail: string, socialLoginButtons: string, magicLinkForm: array{actionUrl: string, nonceField: string, returnTo: string}, afterLoginForm: string, returnField: string, returnTo: string, loginExpanded: bool, showPoints: bool}
     */
    public static function build(): array
    {
        $return = MagicLinkReturn::fromRequest();
        $view = AuthView::fromRequest();
        $triedPassword = isset($_POST['login']);
        $invalidField = AuthField::rejected();
        $notices = WcNotices::withoutEmptyWrapper(AccountHook::BeforeLogin->render());

        return [
            'account' => ['isAuthenticated' => false],
            'loginUrl' => AuthView::Login->url($return),
            'tabs' => array_map(static fn (AuthView $tab): array => [
                'label' => $tab->label(),
                'url' => $tab->url($return),
                'isActive' => $tab === $view,
            ], AuthView::cases()),
            'isRegistering' => $view === AuthView::Register,
            'linkSent' => !empty($_GET[MagicLink::SENT_PARAM]),
            'loginNotices' => $triedPassword ? '' : $notices,
            'passwordNotices' => $triedPassword ? $notices : '',
            'invalidField' => $invalidField->value ?? '',
            'enteredUsername' => self::entered('username'),
            'enteredEmail' => self::entered('email'),
            'socialLoginButtons' => AccountHook::PasswordlessLogin->render(),
            'magicLinkForm' => MagicLink::requestFormContext($return),
            'afterLoginForm' => AccountHook::AfterLogin->render(),
            'returnField' => MagicLinkReturn::REQUEST_FIELD,
            'returnTo' => $return === MagicLinkReturn::Dashboard ? '' : $return->value,
            'loginExpanded' => $triedPassword || isset($_GET['password-reset']),
            'showPoints' => OptionsRepository::instance()->loyalty()->isEnabled(),
        ];
    }

    private static function entered(string $field): string
    {
        $value = $_POST[$field] ?? '';

        return is_string($value) ? sanitize_text_field(wp_unslash($value)) : '';
    }
}
