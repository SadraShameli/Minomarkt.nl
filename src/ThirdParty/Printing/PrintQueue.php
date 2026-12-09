<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

use App\Core\Bootable;
use App\Order\OrderHook;
use App\Order\OrderMeta;

final class PrintQueue implements Bootable
{
    public function boot(): void
    {
        foreach (OrderHook::processingTransitions() as $hook) {
            add_action($hook->value, [$this, 'enqueue'], 20, 2);
        }
    }

    public function enqueue(int $orderId, ?\WC_Order $order = null): void
    {
        $order = $order instanceof \WC_Order ? $order : wc_get_order($orderId);
        if (!$order instanceof \WC_Order) {
            return;
        }

        do_action(PrintHook::Requested->value, $order, false);
    }

    /**
     * @return array<int, \WC_Order>
     */
    public static function pending(int $limit = 20): array
    {
        $orders = wc_get_orders([
            'limit' => $limit,
            'orderby' => 'date',
            'order' => 'ASC',
            'meta_query' => [
                [
                    'key' => OrderMeta::PRINT_PENDING->value,
                    'value' => '1',
                    'compare' => '=',
                ],
            ],
        ]);

        return is_array($orders) ? array_values($orders) : [];
    }

    /**
     * @return array<int, \WC_Order>
     */
    public static function recentlySubmitted(int $limit = 10): array
    {
        $orders = wc_get_orders([
            'limit' => $limit,
            'orderby' => 'meta_value',
            'meta_key' => OrderMeta::PRINT_SUBMITTED_AT->value,
            'order' => 'DESC',
            'meta_query' => [
                [
                    'key' => OrderMeta::PRINT_SUBMITTED_AT->value,
                    'compare' => 'EXISTS',
                ],
            ],
        ]);

        return is_array($orders) ? array_values(array_filter($orders, static fn (mixed $order): bool => $order instanceof \WC_Order)) : [];
    }

    public static function isPending(\WC_Order $order): bool
    {
        return (string) $order->get_meta(OrderMeta::PRINT_PENDING->value) === '1';
    }

    public static function submittedAt(\WC_Order $order): ?\DateTimeImmutable
    {
        $submittedAt = (string) $order->get_meta(OrderMeta::PRINT_SUBMITTED_AT->value);
        $timestamp = $submittedAt !== '' ? strtotime($submittedAt) : false;

        return $timestamp !== false ? (new \DateTimeImmutable('@' . $timestamp))->setTimezone(wp_timezone()) : null;
    }

    public static function synchronize(\WC_Order $order, bool $pending, ?int $submittedAt): void
    {
        $changed = false;
        $pendingValue = $pending ? '1' : '0';
        if ((string) $order->get_meta(OrderMeta::PRINT_PENDING->value, true) !== $pendingValue) {
            $order->update_meta_data(OrderMeta::PRINT_PENDING->value, $pendingValue);
            $changed = true;
        }
        if ($submittedAt !== null && (string) $order->get_meta(OrderMeta::PRINT_SUBMITTED_AT->value, true) !== gmdate('c', $submittedAt)) {
            $order->update_meta_data(OrderMeta::PRINT_SUBMITTED_AT->value, gmdate('c', $submittedAt));
            $changed = true;
        }
        if ($changed) {
            $order->save();
        }
    }

    public static function requeue(\WC_Order $order): void
    {
        do_action(PrintHook::Requested->value, $order, true);
    }
}
