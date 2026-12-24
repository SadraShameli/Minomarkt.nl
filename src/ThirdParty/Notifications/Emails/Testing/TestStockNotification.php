<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

use Automattic\WooCommerce\Internal\DataStores\StockNotifications\StockNotificationsDataStore;
use Automattic\WooCommerce\Internal\StockNotifications\Notification;

final class TestStockNotification extends Notification
{
    private const string STORE = 'stock_notification';

    public static function for(TestCustomer $customer, \WC_Product $product): self
    {
        $register = static fn (array $stores): array => $stores + [self::STORE => StockNotificationsDataStore::class];
        add_filter('woocommerce_data_stores', $register);

        try {
            $notification = new self();
        } finally {
            remove_filter('woocommerce_data_stores', $register);
        }

        $notification->set_product_id($product->get_id());
        $notification->set_user_id($customer->user->ID);
        $notification->set_user_email($customer->user->user_email);

        return $notification;
    }

    /**
     * @return int
     */
    public function save()
    {
        return $this->get_id();
    }
}
