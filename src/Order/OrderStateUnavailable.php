<?php

declare(strict_types=1);

namespace App\Order;

final class OrderStateUnavailable extends \RuntimeException
{
    public function __construct(int $orderId)
    {
        parent::__construct(sprintf('Cannot refresh authoritative state for order %d.', $orderId));
    }
}
