<?php

declare(strict_types=1);

namespace App\Order;

use App\Listing\SearchWords;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final readonly class CustomerOrders
{
    public function __construct(private int $customerId)
    {
    }

    /**
     * @param list<string> $statuses
     * @return list<int>
     */
    public function ids(array $statuses): array
    {
        return $this->query(['status' => $statuses]);
    }

    /**
     * @return list<int>
     */
    public function idsActiveFirst(): array
    {
        $active = $this->ids(OrderStatus::activeValues());

        return [...$active, ...array_values(array_diff($this->ids(self::visibleStatuses()), $active))];
    }

    /**
     * @return list<string>
     */
    public static function visibleStatuses(): array
    {
        return array_values(array_diff(array_keys(wc_get_order_statuses()), [WcOrderStatus::CHECKOUT_DRAFT, 'wc-' . WcOrderStatus::CHECKOUT_DRAFT]));
    }

    /**
     * @param list<int> $ids
     * @return list<int>
     */
    public function matching(array $ids, SearchWords $search): array
    {
        foreach ($search->words as $word) {
            $named = $search->isNumber() ? [] : $this->query(['s' => $word, 'search_filter' => 'products']);
            $ids = array_values(array_filter(
                $ids,
                static fn (int $id): bool => (ctype_digit($word) && str_contains((string) $id, $word)) || in_array($id, $named, true),
            ));
        }

        return $ids;
    }

    /**
     * @param list<int> $ids
     * @return list<\WC_Order>
     */
    public function load(array $ids): array
    {
        if ($this->customerId <= 0 || $ids === []) {
            return [];
        }

        $orders = wc_get_orders([
            'customer_id' => $this->customerId,
            'post__in' => $ids,
            'limit' => count($ids),
        ]);
        $found = [];
        foreach (is_array($orders) ? $orders : [] as $order) {
            if ($order instanceof \WC_Order) {
                $found[$order->get_id()] = $order;
            }
        }

        return array_values(array_filter(array_map(static fn (int $id): ?\WC_Order => $found[$id] ?? null, $ids)));
    }

    /**
     * @param array<string, mixed> $conditions
     * @return list<int>
     */
    private function query(array $conditions): array
    {
        if ($this->customerId <= 0) {
            return [];
        }

        $ids = wc_get_orders([
            ...$conditions,
            'customer_id' => $this->customerId,
            'limit' => -1,
            'orderby' => 'date',
            'order' => 'DESC',
            'return' => 'ids',
        ]);

        return is_array($ids) ? array_values(array_filter($ids, is_int(...))) : [];
    }
}
