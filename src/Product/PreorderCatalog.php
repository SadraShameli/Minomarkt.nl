<?php

declare(strict_types=1);

namespace App\Product;

use App\Order\Order;
use App\Order\OrderQuery;
use App\Order\OrderStatus;

final readonly class PreorderCatalog
{
    private const PRODUCT_POST_TYPE = 'product';

    private const PUBLISHED = 'publish';

    /**
     * @return list<PreorderWindow>
     */
    public function upcoming(?\DateTimeImmutable $now = null, bool $includePurchased = false): array
    {
        $now ??= new \DateTimeImmutable('now', wp_timezone());
        $today = $now->setTime(0, 0);

        $productIds = get_posts([
            'post_type' => self::PRODUCT_POST_TYPE,
            'post_status' => self::PUBLISHED,
            'posts_per_page' => -1,
            'fields' => 'ids',
            'no_found_rows' => true,
            'meta_query' => [
                [
                    'key' => Product::FIELD_PREORDER_PICKUP_DATE,
                    'value' => '',
                    'compare' => '!=',
                ],
            ],
        ]);

        $windows = [];
        $purchasedByDay = [];
        foreach ($productIds as $productId) {
            $product = Product::find((int) $productId);
            $preorder = $product?->preorder();
            if ($product === null || $preorder === null || $preorder->pickupDate < $today) {
                continue;
            }

            $wc = $product->wc();
            $day = $preorder->pickupDateKey();
            if ($includePurchased) {
                $purchasedByDay[$day] ??= $this->purchasedOn($preorder->pickupDate);
            }

            $windows[] = new PreorderWindow(
                productId: $product->id(),
                name: html_entity_decode($product->name(), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                preorder: $preorder,
                isOpen: $preorder->isOpen($now),
                inStock: $wc->is_in_stock(),
                remaining: $wc->managing_stock() ? max(0, (int) $wc->get_stock_quantity()) : null,
                purchased: $purchasedByDay[$day][$product->id()]['purchased'] ?? 0,
                toPrepare: $purchasedByDay[$day][$product->id()]['toPrepare'] ?? 0,
            );
        }

        usort($windows, static fn (PreorderWindow $a, PreorderWindow $b): int => ($a->preorder->pickupDate <=> $b->preorder->pickupDate) ?: strcasecmp($a->name, $b->name));

        return $windows;
    }

    /** @return array<int, array{purchased: int, toPrepare: int}> */
    private function purchasedOn(\DateTimeImmutable $day): array
    {
        $until = $day->modify('+1 day');
        $quantities = [];
        foreach (OrderQuery::forSlotDay($day, OrderQuery::paidStatuses()) as $order) {
            $pickup = Order::from($order)->slotStart();
            $status = $order->get_status();
            $cashAtPickup = $order->get_payment_method() === \WC_Gateway_COD::ID && in_array($status, OrderStatus::activeValues(), true);
            if ((!$order->is_paid() && !$cashAtPickup) || $pickup === null || $pickup < $day || $pickup >= $until) {
                continue;
            }

            foreach ($order->get_items() as $item) {
                if (!$item instanceof \WC_Order_Item_Product) {
                    continue;
                }

                $id = $item->get_product_id();
                $quantity = max(0, (int) $item->get_quantity() + (int) $order->get_qty_refunded_for_item($item->get_id()));
                $quantities[$id] ??= ['purchased' => 0, 'toPrepare' => 0];
                $quantities[$id]['purchased'] += $quantity;
                if (in_array($status, OrderStatus::stillOpenValues(), true)) {
                    $quantities[$id]['toPrepare'] += $quantity;
                }
            }
        }

        return $quantities;
    }
}
