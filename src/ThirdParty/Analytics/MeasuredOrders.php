<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Content\PostType;

final class MeasuredOrders
{
    public static function forget(string $clientId): void
    {
        $orders = wc_get_orders([
            'type' => PostType::Order->value,
            'limit' => -1,
            'meta_query' => [['key' => AnalyticsOrderMeta::CLIENT_ID->value, 'value' => $clientId]],
        ]);

        foreach (is_array($orders) ? $orders : [] as $order) {
            if ($order instanceof \WC_Order) {
                AnalyticsOrderMeta::forgetVisitor($order);
                $order->save_meta_data();
            }
        }
    }
}
