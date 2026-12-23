<?php

declare(strict_types=1);

namespace App\Forms;

final class FormConsent
{
    public static function html(): string
    {
        $url = get_privacy_policy_url();
        $policy = __('privacyverklaring', 'minomarkt');

        return sprintf(
            __('Ik ga akkoord met de verwerking van mijn gegevens voor deze aanvraag, zoals beschreven in onze %s.', 'minomarkt'),
            $url === '' ? $policy : sprintf('<a href="%s" target="_blank" rel="noopener">%s</a>', esc_url($url), $policy),
        );
    }
}
