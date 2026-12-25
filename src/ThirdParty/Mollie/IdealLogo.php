<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Core\Bootable;

final class IdealLogo implements Bootable
{
    private const string GATEWAY = 'mollie_wc_gateway_ideal';

    private const string FILE = '/assets/images/logos/ideal-wero.svg';

    public function boot(): void
    {
        add_filter('woocommerce_gateway_icon', [$this, 'official'], 10, 2);
    }

    public function official(mixed $icon, mixed $gatewayId): string
    {
        return $gatewayId === self::GATEWAY
            ? sprintf('<img src="%s" width="80" height="30" alt="">', esc_url(get_theme_file_uri(self::FILE)))
            : (is_string($icon) ? $icon : '');
    }
}
