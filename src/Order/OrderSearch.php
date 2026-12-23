<?php

declare(strict_types=1);

namespace App\Order;

use App\Core\Content\PostType;

final class OrderSearch
{
    public const MAX_RESULTS = 24;

    private const MAX_CANDIDATES = 200;

    private const MIN_TERM_LENGTH = 2;

    private const DUTCH_TRUNK_PREFIX = '0';

    private const DUTCH_COUNTRY_PREFIX = '+31';

    /**
     * @return list<Order>
     */
    public static function find(string $term, int $limit = self::MAX_RESULTS): array
    {
        $term = trim($term);
        $number = ltrim($term, '#');
        $orderId = ctype_digit($number) ? (int) $number : 0;
        $broad = mb_strlen($orderId > 0 ? $number : $term) >= self::MIN_TERM_LENGTH;
        if (!$broad && $orderId <= 0) {
            return [];
        }

        $ids = [];
        if ($orderId > 0) {
            $ids[$orderId] = true;
        }

        foreach ($broad ? self::variants($term) : [] as $variant) {
            foreach (self::storeMatches($variant) as $id) {
                $ids[$id] = true;
            }
        }

        krsort($ids);

        $orders = [];
        foreach (array_slice(array_keys($ids), 0, self::MAX_CANDIDATES) as $id) {
            $order = Order::find($id);
            if ($order === null || !in_array($order->status(), OrderStatus::reportableValues(), true)) {
                continue;
            }

            $orders[] = $order;
            if (count($orders) >= $limit) {
                break;
            }
        }

        return $orders;
    }

    /**
     * @return list<string>
     */
    private static function variants(string $term): array
    {
        $variants = [$term];
        $digits = (string) preg_replace('/[\s\-()]/', '', $term);

        if ($digits !== $term && ctype_digit(ltrim($digits, '+'))) {
            $variants[] = $digits;
        }

        if (ctype_digit($digits) && str_starts_with($digits, self::DUTCH_TRUNK_PREFIX) && strlen($digits) >= 9) {
            $variants[] = self::DUTCH_COUNTRY_PREFIX . substr($digits, 1);
        }

        return array_values(array_unique($variants));
    }

    /**
     * @return list<int>
     */
    private static function storeMatches(string $term): array
    {
        $matches = wc_get_orders([
            's' => $term,
            'type' => PostType::Order->value,
            'status' => OrderStatus::reportableValues(),
            'limit' => self::MAX_CANDIDATES,
            'orderby' => 'date',
            'order' => 'DESC',
            'return' => 'ids',
        ]);

        return is_array($matches)
            ? array_values(array_map(static fn (\WC_Order|int $match): int => $match instanceof \WC_Order ? (int) $match->get_id() : $match, $matches))
            : [];
    }
}
