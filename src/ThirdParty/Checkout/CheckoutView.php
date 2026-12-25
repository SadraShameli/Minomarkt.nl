<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\WooContext;
use App\Order\Order;

enum CheckoutView: string
{
    case Form = 'form';
    case Empty = 'empty';
    case Pay = 'pay';
    case Received = 'received';

    private const string PAY_ENDPOINT = 'order-pay';

    public static function current(): self
    {
        return match (true) {
            is_wc_endpoint_url('order-received') => self::Received,
            is_wc_endpoint_url(self::PAY_ENDPOINT) => self::Pay,
            WooContext::cart()?->is_empty() ?? true => self::Empty,
            default => self::Form,
        };
    }

    public function showsMenu(): bool
    {
        return $this === self::Received;
    }

    public function showsSteps(): bool
    {
        return $this === self::Form || $this === self::Pay;
    }

    public function hasPickupMoment(): bool
    {
        $order = $this->isPaying() ? self::orderToPay() : null;

        return $order !== null && Order::from($order)->slotStart() !== null && OrderPayGuard::canPayAgain($order);
    }

    public static function orderToPay(): ?\WC_Order
    {
        $order = wc_get_order(absint(get_query_var(self::PAY_ENDPOINT)));

        return $order instanceof \WC_Order ? $order : null;
    }

    public function isPaying(): bool
    {
        return $this === self::Pay;
    }
}
