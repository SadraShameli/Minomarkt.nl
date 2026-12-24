<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Core\Bootable;
use App\Order\OrderHook;
use Automattic\WooCommerce\Enums\OrderStatus;

final class CancelledPayment implements Bootable
{
    private const string AFTER_WEBHOOK = 'mollie-payments-for-woocommerce_after_webhook_action';

    private const int AFTER_MOLLIE = 20;

    private const int BEFORE_MAILS = 5;

    public function boot(): void
    {
        add_filter('woocommerce_cancel_unpaid_order', [$this, 'closeOrder'], self::AFTER_MOLLIE, 2);
        add_action(self::AFTER_WEBHOOK, [$this, 'forgetAfterWebhook'], 10, 2);
        add_action(OrderHook::STATUS_CANCELLED->value, [$this, 'forgetReference'], self::BEFORE_MAILS);
    }

    public function closeOrder(bool $isClosed, \WC_Order $order): bool
    {
        if ($isClosed) {
            return true;
        }

        $fresh = wc_get_order($order->get_id());
        if (!$fresh instanceof \WC_Order || !$fresh->has_status(OrderStatus::PENDING) || !MollieGateway::handles($fresh)) {
            return false;
        }
        $cancelledId = self::cancelledId($fresh);

        return $cancelledId !== '' && $cancelledId === $fresh->get_transaction_id();
    }

    public function forgetAfterWebhook(mixed $payment, \WC_Order $order): void
    {
        $this->forgetReference($order->get_id());
    }

    public function forgetReference(int $orderId): void
    {
        $order = wc_get_order($orderId);
        if (!$order instanceof \WC_Order || $order->get_meta(MollieOrderMeta::PaymentId->value) !== '') {
            return;
        }

        $cancelledId = self::cancelledId($order);
        if ($cancelledId !== '' && $order->get_meta(MollieOrderMeta::OrderReference->value) === $cancelledId) {
            $order->delete_meta_data(MollieOrderMeta::OrderReference->value);
            $order->save_meta_data();
        }
    }

    private static function cancelledId(\WC_Order $order): string
    {
        $cancelledId = $order->get_meta(MollieOrderMeta::CancelledPaymentId->value);

        return is_string($cancelledId) ? $cancelledId : '';
    }
}
