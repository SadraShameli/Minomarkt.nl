<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\WooContext;
use App\Order\Order;
use App\Order\OrderMeta;
use App\ThirdParty\Pickup\PickupHold;
use Automattic\WooCommerce\Enums\OrderStatus;

final readonly class CheckoutResumption
{
    private const string SESSION_KEY = 'order_awaiting_payment';

    private function __construct(private \WC_Order $order)
    {
    }

    public static function current(?\WC_Order $candidate = null): ?self
    {
        $cart = WooContext::cart();
        if (!$cart instanceof \WC_Cart) {
            return null;
        }

        $orderId = self::awaitingOrderId();
        if ($orderId <= 0 || ($candidate !== null && (int) $candidate->get_id() !== $orderId)) {
            return null;
        }
        $order = Order::findFresh($orderId)?->wc();
        if (!$order instanceof \WC_Order
            || !$order->has_status([OrderStatus::PENDING, OrderStatus::FAILED])
            || !$order->has_cart_hash($cart->get_cart_hash())
            || (int) $order->get_customer_id() !== get_current_user_id()
        ) {
            return null;
        }

        return new self($order);
    }

    public static function awaitingOrderId(): int
    {
        $session = function_exists('WC') ? WC()->session : null;

        return $session instanceof \WC_Session ? absint($session->get(self::SESSION_KEY)) : 0;
    }

    public function orderId(): int
    {
        return (int) $this->order->get_id();
    }

    public function heldOrderIdForSlot(string $start, \DateTimeImmutable $now, int $legacyHoldMinutes): int
    {
        return (string) $this->order->get_meta(OrderMeta::PICKUP_SLOT_START->value) === $start
            && PickupHold::active($this->order, $now, $legacyHoldMinutes)
                ? $this->orderId()
                : 0;
    }
}
