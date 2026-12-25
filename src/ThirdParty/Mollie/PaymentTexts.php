<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Core\Bootable;

final class PaymentTexts implements Bootable
{
    private const string TEXT_HOOK = 'gettext_mollie-payments-for-woocommerce';

    public function boot(): void
    {
        if (!is_admin() || wp_doing_ajax()) {
            add_filter(self::TEXT_HOOK, [$this, 'translate'], 10, 2);
        }
    }

    public function translate(string $translation, string $original): string
    {
        return match ($original) {
            'Name on card' => __('Naam op de kaart *', 'minomarkt'),
            'Card number' => __('Kaartnummer *', 'minomarkt'),
            'Expiry date' => __('Vervaldatum (MM / JJ) *', 'minomarkt'),
            'CVC/CVV' => __('CVC/CVV *', 'minomarkt'),
            '%1$s Secure payments provided by %2$s' => __('%1$s Veilig betalen via %2$s', 'minomarkt'),
            default => $translation,
        };
    }
}
