<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Core\Bootable;
use Automattic\WooCommerce\Enums\OrderStatus;

final class CancelledPayment implements Bootable
{
    private const int AFTER_MOLLIE = 20;

    private const array CUSTOMER_ORIGINS = ['checkout', 'store-api'];

    public function boot(): void
    {
        add_filter('woocommerce_cancel_unpaid_order', [$this, 'closeOrder'], self::AFTER_MOLLIE, 2);
    }

    public function closeOrder(bool $isClosed, \WC_Order $order): bool
    {
        if ($isClosed) {
            return true;
        }

        $fresh = wc_get_order($order->get_id());
        if (
            !$fresh instanceof \WC_Order
            || !in_array($fresh->get_created_via(), self::CUSTOMER_ORIGINS, true)
            || !$fresh->has_status(OrderStatus::PENDING)
            || !MollieGateway::handles($fresh)
        ) {
            return false;
        }
        $cancelledId = self::cancelledId($fresh);

        return $cancelledId !== '' && $cancelledId === $fresh->get_transaction_id();
    }

    private static function cancelledId(\WC_Order $order): string
    {
        $cancelledId = $order->get_meta(MollieOrderMeta::CancelledPaymentId->value);

        return is_string($cancelledId) ? $cancelledId : '';
    }
}
