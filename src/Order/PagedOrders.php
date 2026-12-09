<?php

declare(strict_types=1);

namespace App\Order;

final readonly class PagedOrders
{
    /**
     * @param array<int, \WC_Order> $orders
     */
    public function __construct(
        public array $orders,
        public int $total,
        public int $totalPages,
    ) {
    }
}
