<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\WooContext;

final class CheckoutReload
{
    private const SESSION_KEY = 'reload_checkout';

    public static function request(string $reason): void
    {
        $session = WooContext::session();
        if ($session === null) {
            error_log(sprintf('[Mino Checkout] WooCommerce session unavailable; checkout reload not requested after %s', $reason));

            return;
        }

        $session->set(self::SESSION_KEY, true);
    }
}
