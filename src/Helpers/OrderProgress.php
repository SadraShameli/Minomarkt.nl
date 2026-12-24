<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use App\Order\OrderStatus;
use App\ThirdParty\Checkout\OrderStatuses;

final readonly class OrderProgress
{
    /**
     * @param list<OrderStep> $steps
     */
    public function __construct(public array $steps)
    {
    }

    public static function of(\WC_Order $order): ?self
    {
        $labels = OrderStatuses::customerTimeline();
        $reached = Order::from($order)->isHandedOver() ? OrderStatus::PICKED_UP->wcKey() : 'wc-' . $order->get_status();
        $current = array_search($reached, array_keys($labels), true);
        if ($current === false) {
            return null;
        }

        $steps = [];
        foreach (array_keys($labels) as $index => $key) {
            $status = OrderStatus::from(substr($key, strlen('wc-')));
            $steps[] = new OrderStep(
                $labels[$key],
                (string) wc_get_order_status_name($status->value),
                self::drawing($status),
                $status === OrderStatus::RECEIVED ? (string) wp_date('j F · H:i', (int) $order->get_date_created()?->getTimestamp()) : '',
                $index < $current,
                $index === $current,
                $status->isFinal(),
            );
        }

        return new self($steps);
    }

    private static function drawing(OrderStatus $status): string
    {
        return match ($status) {
            OrderStatus::RECEIVED => 'account/phone',
            OrderStatus::PREPARING => 'drawings/grill',
            OrderStatus::READY_PICKUP => 'drawings/bag',
            OrderStatus::PICKED_UP, OrderStatus::COMPLETED, OrderStatus::NO_SHOW, OrderStatus::CANCELLED => 'drawings/wrap',
        };
    }
}
