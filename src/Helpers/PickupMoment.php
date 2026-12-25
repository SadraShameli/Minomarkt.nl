<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use Automattic\WooCommerce\Enums\OrderStatus;

final readonly class PickupMoment
{
    private const WITHOUT_PICKUP = [
        OrderStatus::CANCELLED,
        OrderStatus::REFUNDED,
        OrderStatus::FAILED,
    ];

    public function __construct(
        public string $day,
        public string $shortDay,
        public string $time,
        public int $timestamp,
    ) {
    }

    public static function dayLabel(int $timestamp): string
    {
        return ucfirst((string) wp_date('l j F', $timestamp));
    }

    public static function of(\WC_Order $order): ?self
    {
        if ($order->has_status(self::WITHOUT_PICKUP)) {
            return null;
        }

        $wrapped = Order::from($order);
        $start = $wrapped->slotStart();
        $time = $wrapped->slotShortLabel();
        if ($start === null || $time === '') {
            return null;
        }

        $timestamp = $start->getTimestamp();
        $isToday = wp_date('Y-m-d', $timestamp) === wp_date('Y-m-d');

        return new self(
            $isToday ? __('Vandaag', 'minomarkt') : self::dayLabel($timestamp),
            (string) wp_date('D j M', $timestamp),
            $time,
            $timestamp,
        );
    }
}
