<?php

declare(strict_types=1);

namespace App\Forms;

final class FormPrivacyNote
{
    public static function html(): string
    {
        $url = get_privacy_policy_url();
        $policy = __('privacybeleid', 'minomarkt');

        return sprintf(
            __('We gebruiken je gegevens alleen om contact op te nemen. Zie ons %s.', 'minomarkt'),
            $url === '' ? $policy : sprintf('<a href="%s" target="_blank" rel="noopener">%s</a>', esc_url($url), $policy),
        );
    }
}
