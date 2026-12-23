<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Order\Order;
use App\Order\OrderStatus;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final class OrderLifecycleClassifier
{
    public static function classify(\WC_Order $order, ?OrderLifecycleState $override = null): OrderSettlement
    {
        return self::build($order, $override, (float) $order->get_total_refunded());
    }

    public static function classifyUncached(\WC_Order $order, ?OrderLifecycleState $override = null): OrderSettlement
    {
        $refunds = wc_get_orders([
            'type' => 'shop_order_refund',
            'parent' => (int) $order->get_id(),
            'limit' => -1,
        ]);

        $refunded = 0.0;
        foreach (is_array($refunds) ? $refunds : [] as $refund) {
            if ($refund instanceof \WC_Order_Refund) {
                $refunded += (float) $refund->get_amount();
            }
        }

        return self::build($order, $override, $refunded);
    }

    private static function build(\WC_Order $order, ?OrderLifecycleState $override, float $refunded): OrderSettlement
    {
        $isPaid = self::isPaid($order);

        return new OrderSettlement(
            $override ?? self::state((string) $order->get_status(), $isPaid),
            $isPaid,
            self::refundedFraction((float) $order->get_total(), $refunded),
        );
    }

    public static function isLive(string $status): bool
    {
        return in_array($status, [
            WcOrderStatus::PENDING,
            WcOrderStatus::ON_HOLD,
            OrderStatus::RECEIVED->value,
            OrderStatus::PREPARING->value,
            OrderStatus::READY_PICKUP->value,
        ], true);
    }

    public static function isAwaitingOutcome(string $status): bool
    {
        return self::isLive($status) || in_array($status, [OrderStatus::NO_SHOW->value, WcOrderStatus::FAILED], true);
    }

    private static function state(string $status, bool $isPaid): OrderLifecycleState
    {
        return match ($status) {
            OrderStatus::PICKED_UP->value, OrderStatus::COMPLETED->value => OrderLifecycleState::Fulfilled,
            OrderStatus::NO_SHOW->value => $isPaid ? OrderLifecycleState::NoShowPaid : OrderLifecycleState::NoShowUnpaid,
            OrderStatus::CANCELLED->value => $isPaid ? OrderLifecycleState::Open : OrderLifecycleState::EndedUnpaid,
            WcOrderStatus::REFUNDED => OrderLifecycleState::Refunded,
            WcOrderStatus::FAILED,
            WcOrderStatus::CHECKOUT_DRAFT,
            WcOrderStatus::DRAFT,
            WcOrderStatus::AUTO_DRAFT,
            WcOrderStatus::NEW => OrderLifecycleState::EndedUnpaid,
            WcOrderStatus::TRASH => OrderLifecycleState::Voided,
            default => OrderLifecycleState::Open,
        };
    }

    private static function isPaid(\WC_Order $order): bool
    {
        return Order::from($order)->isPaid()
            && (string) $order->get_payment_method() !== \WC_Gateway_COD::ID
            && (float) $order->get_total() > 0.0;
    }

    private static function refundedFraction(float $total, float $refunded): float
    {
        if ($total <= 0.0) {
            return 0.0;
        }

        return min(1.0, max(0.0, round($refunded / $total, 6)));
    }
}
