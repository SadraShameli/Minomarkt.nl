<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;

final readonly class ProductStructuredData implements Bootable
{
    private const string SUMMARY = 'woocommerce_single_product_summary';

    private const int PRIORITY = 60;

    public function boot(): void
    {
        add_action('wp', [$this, 'leaveToTheme']);
    }

    public function leaveToTheme(): void
    {
        remove_action(self::SUMMARY, [WC()->structured_data, 'generate_product_data'], self::PRIORITY);
    }
}
