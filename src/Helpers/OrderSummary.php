<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Account\Sections\OrderDetailSection;

final readonly class OrderSummary
{
    /**
     * @param array<int, string> $thumbnails
     */
    public function __construct(
        public int $id,
        public string $number,
        public string $statusKey,
        public string $statusLabel,
        public int $itemsCount,
        public string $totalHtml,
        public string $pickupSlot,
        public array $thumbnails,
        public string $detailUrl,
        public string $reorderUrl,
        public ?int $dateTimestamp,
    ) {
    }

    public static function fromOrder(\WC_Order $order): self
    {
        $orderId = (int) $order->get_id();

        return new self(
            id: $orderId,
            number: (string) $order->get_order_number(),
            statusKey: 'wc-' . $order->get_status(),
            statusLabel: (string) wc_get_order_status_name($order->get_status()),
            itemsCount: (int) $order->get_item_count(),
            totalHtml: (string) $order->get_formatted_order_total(),
            pickupSlot: Order::from($order)->slotLabel(),
            thumbnails: self::thumbnails($order, 3),
            detailUrl: OrderDetailSection::urlFor($orderId),
            reorderUrl: ReorderLink::url($order),
            dateTimestamp: $order->get_date_created()?->getTimestamp(),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toDashboardArray(): array
    {
        return [
            'id' => $this->id,
            'number' => $this->number,
            'date' => (string) wp_date('j M Y', (int) $this->dateTimestamp),
            'statusKey' => $this->statusKey,
            'statusLabel' => $this->statusLabel,
            'itemsCount' => $this->itemsCount,
            'totalHtml' => $this->totalHtml,
            'thumbnails' => $this->thumbnails,
            'pickupSlot' => $this->pickupSlot,
            'trackUrl' => $this->detailUrl,
            'reorderUrl' => $this->reorderUrl,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toListArray(): array
    {
        return [
            'id' => $this->id,
            'number' => $this->number,
            'statusKey' => $this->statusKey,
            'statusLabel' => $this->statusLabel,
            'dateCreated' => (string) wp_date('j F Y · H:i', (int) $this->dateTimestamp),
            'totalHtml' => $this->totalHtml,
            'itemsCount' => $this->itemsCount,
            'pickupSlot' => $this->pickupSlot,
            'thumbnails' => $this->thumbnails,
            'url' => $this->detailUrl,
            'reorderUrl' => $this->reorderUrl,
        ];
    }

    /**
     * @return array<int, string>
     */
    private static function thumbnails(\WC_Order $order, int $max): array
    {
        $thumbs = [];
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }
            $product = $item->get_product();
            if (!$product instanceof \WC_Product) {
                continue;
            }
            $imageId = (int) $product->get_image_id();
            $thumbs[] = $imageId > 0
                ? (string) wp_get_attachment_image_url($imageId, 'thumbnail')
                : (string) wc_placeholder_img_src('thumbnail');
            if (count($thumbs) >= $max) {
                break;
            }
        }

        return $thumbs;
    }
}
