<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use App\ThirdParty\Account\View\OrderLineView;

final readonly class OrderReceipt
{
    /**
     * @param list<OrderLineView> $lines
     */
    private function __construct(
        public string $number,
        public string $placedAt,
        public string $pickupDay,
        public string $pickupTime,
        public string $note,
        public array $lines,
        public OrderAmounts $amounts,
    ) {
    }

    public static function of(\WC_Order $order): self
    {
        $wrapped = Order::from($order);
        $start = $wrapped->slotStart();
        $time = $wrapped->slotShortLabel();

        $lines = [];
        foreach ($order->get_items() as $item) {
            if ($item instanceof \WC_Order_Item_Product) {
                $lines[] = OrderLineView::fromItem($order, $item);
            }
        }

        return new self(
            $wrapped->number(),
            (string) wp_date('j F Y · H:i', (int) $order->get_date_created()?->getTimestamp()),
            $start !== null && $time !== '' ? (string) wp_date('l j F', $start->getTimestamp()) : '',
            $time,
            $wrapped->customerNote(),
            $lines,
            OrderAmounts::of($order),
        );
    }
}
