<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Consent\ConsentChoice;
use App\Consent\ConsentKind;
use App\Core\Bootable;

final class OrderAnalyticsCapture implements Bootable
{
    public function boot(): void
    {
        add_action('woocommerce_checkout_create_order', [$this, 'capture']);
    }

    public function capture(\WC_Order $order): void
    {
        $credentials = Ga4Credentials::fromConstants();
        if ($credentials === null || ConsentChoice::ofVisitor()->refuses(ConsentKind::Statistics)) {
            AnalyticsOrderMeta::forgetVisitor($order);

            return;
        }

        $cookies = GaCookies::fromRequest($credentials->measurementId);
        if ($cookies->clientId === '') {
            return;
        }

        $order->update_meta_data(AnalyticsOrderMeta::CLIENT_ID->value, $cookies->clientId);
        $order->update_meta_data(AnalyticsOrderMeta::SESSION_ID->value, $cookies->sessionId);
        $order->update_meta_data(AnalyticsOrderMeta::CONSENT_GRANTED->value, '1');
    }
}
