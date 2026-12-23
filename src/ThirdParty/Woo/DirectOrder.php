<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;

final class DirectOrder implements Bootable
{
    public const string FIELD = 'mino_direct_order';

    public function boot(): void
    {
        add_filter('woocommerce_add_to_cart_redirect', [$this, 'returnToProduct'], 10, 2);
    }

    public function returnToProduct(mixed $url, mixed $product = null): mixed
    {
        return !empty($_POST[self::FIELD]) && $product instanceof \WC_Product ? $product->get_permalink() : $url;
    }
}
