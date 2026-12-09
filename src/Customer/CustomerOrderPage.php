<?php

declare(strict_types=1);

namespace App\Customer;

use App\Order\Order;

final readonly class CustomerOrderPage
{
    /** @param list<Order> $orders */
    public function __construct(public array $orders, public int $page, public int $total)
    {
    }

    public function totalPages(int $perPage): int
    {
        return max(1, (int) ceil($this->total / max(1, $perPage)));
    }
}
