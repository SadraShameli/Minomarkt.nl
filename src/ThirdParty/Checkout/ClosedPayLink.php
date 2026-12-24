<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;

final class ClosedPayLink implements Bootable
{
    private const string PAY_ENDPOINT = 'order-pay';

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'showOrder']);
    }

    public function showOrder(): void
    {
        if (!is_wc_endpoint_url(self::PAY_ENDPOINT)) {
            return;
        }

        $order = wc_get_order(absint(get_query_var(self::PAY_ENDPOINT)));
        $key = $_GET['key'] ?? null;
        if (
            !$order instanceof \WC_Order
            || !is_string($key)
            || !hash_equals($order->get_order_key(), sanitize_text_field(wp_unslash($key)))
            || $order->needs_payment()
        ) {
            return;
        }

        wp_safe_redirect($order->get_checkout_order_received_url());
        exit;
    }
}
