<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

final class ReorderLink
{
    public static function url(\WC_Order $order): string
    {
        return add_query_arg(
            [
                'action' => Reorder::ACTION,
                'order_id' => $order->get_id(),
                'key' => $order->get_order_key(),
            ],
            admin_url('admin-post.php'),
        );
    }
}
