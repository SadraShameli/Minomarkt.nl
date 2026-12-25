<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use App\Order\OrderStatus;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Account\Sections\OrderDetailSection;
use App\ThirdParty\Bundle\OrderContents;
use App\ThirdParty\Checkout\OrderPayGuard;

final readonly class OrderSummary
{
    private const MAX_PHOTOS = 3;

    /**
     * @param list<int> $photoIds
     */
    public function __construct(
        public string $number,
        public OrderTitle $title,
        public string $statusLabel,
        public bool $isActive,
        public ?OrderProgress $progress,
        public ?PickupMoment $pickup,
        public int $itemsCount,
        public string $totalHtml,
        public array $photoIds,
        public string $date,
        public string $time,
        public string $shortDate,
        public string $url,
        public string $reorderUrl,
        public string $payUrl,
    ) {
    }

    public static function fromOrder(\WC_Order $order): self
    {
        $wrapped = Order::from($order);
        $created = (int) $order->get_date_created()?->getTimestamp();

        return new self(
            number: $wrapped->number(),
            title: OrderTitle::fromOrder($order),
            statusLabel: $wrapped->statusLabel(),
            isActive: $order->has_status(OrderStatus::activeValues()),
            progress: OrderProgress::of($order),
            pickup: PickupMoment::of($order),
            itemsCount: OrderContents::marked($order)->count(),
            totalHtml: (string) wc_price($wrapped->total(), ['currency' => $order->get_currency()]),
            photoIds: self::photoIds($order),
            date: (string) wp_date('j F Y', $created),
            time: (string) wp_date('H:i', $created),
            shortDate: (string) wp_date('j M Y', $created),
            url: OrderDetailSection::urlFor($wrapped->id()),
            reorderUrl: ReorderLink::url($order),
            payUrl: OrderPayGuard::canPayAgain($order) ? (string) $order->get_checkout_payment_url() : '',
        );
    }

    /**
     * @return list<int>
     */
    private static function photoIds(\WC_Order $order): array
    {
        $ids = [];
        foreach ($order->get_items() as $item) {
            $product = $item instanceof \WC_Order_Item_Product ? $item->get_product() : null;
            $id = $product instanceof \WC_Product ? (int) $product->get_image_id() : 0;
            if ($id > 0) {
                $ids[$id] = $id;
            }
        }

        return array_slice(array_values($ids), 0, self::MAX_PHOTOS);
    }
}
