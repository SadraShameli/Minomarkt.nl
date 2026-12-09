<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

use App\ThirdParty\Account\AccountHook;

final class SocialLoginContext
{
    /** @return array{social: ButtonView} */
    public static function build(ButtonAction $action, \NextendSocialProvider $provider, string $redirect): array
    {
        $placement = match (true) {
            is_admin(), did_action('login_init') > 0 => ButtonPlacement::WordPress,
            current_action() === AccountHook::PasswordlessLogin->value => ButtonPlacement::Passwordless,
            default => ButtonPlacement::Account,
        };

        return ['social' => new ButtonView($action->url($provider, $redirect), $action, $placement)];
    }
}
