<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Helpers\ContactChannels;
use App\Order\Order;
use App\Order\OrderStatus;

final class MissedPickupMoment
{
    public static function isOf(\WC_Order $order): bool
    {
        $start = Order::from($order)->slotStart();
        $paidAt = $order->get_date_paid();

        return $start !== null
            && $paidAt !== null
            && $order->has_status(OrderStatus::stillOpenValues())
            && $paidAt->getTimestamp() >= $start->getTimestamp();
    }

    public static function message(): string
    {
        return sprintf(
            __('Je betaling is binnen, maar je afhaalmoment was toen al voorbij. Bel ons op %s, dan spreken we een nieuw moment af.', 'minomarkt'),
            ContactChannels::current()->phone,
        );
    }
}
