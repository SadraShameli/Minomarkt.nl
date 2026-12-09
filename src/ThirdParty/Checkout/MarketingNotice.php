<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Customer\MarketingChannel;
use App\Order\Order;

final class MarketingNotice implements Bootable
{
    public function boot(): void
    {
        add_action('woocommerce_admin_order_data_after_billing_address', [$this, 'renderAdminObjections']);
    }

    public function renderAdminObjections(\WC_Order $order): void
    {
        $objections = Order::from($order)->marketingObjections();
        if ($objections === []) {
            return;
        }

        printf(
            '<p><strong>%s:</strong> %s</p>',
            esc_html__('Bezwaar marketing', 'minomarkt'),
            esc_html(implode(', ', array_map(static fn (MarketingChannel $channel): string => $channel->label(), $objections))),
        );
    }
}
