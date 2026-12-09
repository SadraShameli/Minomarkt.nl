<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionOutcome;
use App\Order\OrderStatus;

final readonly class OrderStatusOutcome implements AdminActionOutcome
{
    public function __construct(
        public int $orderId,
        public ?OrderStatus $fromStatus,
        public ?OrderStatus $toStatus,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'order_id' => (string) $this->orderId,
            'from' => $this->fromStatus->value ?? '',
            'to' => $this->toStatus->value ?? '',
        ];
    }
}
