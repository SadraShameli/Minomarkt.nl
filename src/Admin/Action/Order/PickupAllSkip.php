<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

final readonly class PickupAllSkip
{
    public function __construct(
        public int $orderId,
        public string $number,
        public string $reason,
    ) {
    }

    public function describe(): string
    {
        return sprintf('#%s (%s)', $this->number, $this->reason);
    }
}
