<?php

declare(strict_types=1);

namespace App\Helpers;

final class TaxDisplay
{
    private const INCLUDING_TAX = 'incl';

    public static function ordersIncludeTax(): bool
    {
        return get_option('woocommerce_tax_display_cart') === self::INCLUDING_TAX;
    }
}
