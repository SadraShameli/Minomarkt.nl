<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Account\AccountHook;
use App\ThirdParty\Account\MagicLink;
use App\ThirdParty\Account\MagicLinkReturn;

final class AccountLoginContext
{
    /**
     * @return array{account: array{isAuthenticated: false}, heading: string, intro: string, loginUrl: string, loginNotices: string, socialLoginButtons: string, magicLinkForm: array{actionUrl: string, nonceField: string, returnTo: string}, afterLoginForm: string, returnField: string, returnTo: string, loginExpanded: bool}
     */
    public static function build(): array
    {
        $return = MagicLinkReturn::fromRequest();

        return [
            'account' => ['isAuthenticated' => false],
            'heading' => '',
            'intro' => '',
            'loginUrl' => (string) wc_get_page_permalink('myaccount'),
            'loginNotices' => AccountHook::BeforeLogin->render(),
            'socialLoginButtons' => AccountHook::PasswordlessLogin->render(),
            'magicLinkForm' => MagicLink::requestFormContext($return),
            'afterLoginForm' => AccountHook::AfterLogin->render(),
            'returnField' => MagicLinkReturn::REQUEST_FIELD,
            'returnTo' => $return === MagicLinkReturn::Dashboard ? '' : $return->value,
            'loginExpanded' => isset($_POST['login']),
        ];
    }
}
