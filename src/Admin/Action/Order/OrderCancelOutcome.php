<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionOutcome;

final readonly class OrderCancelOutcome implements AdminActionOutcome
{
    public function __construct(
        public int $orderId,
        public bool $cancelled,
        public bool $refunded,
        public string $amount,
        public string $method,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'order_id' => (string) $this->orderId,
            'cancelled' => $this->cancelled ? '1' : '0',
            'refunded' => $this->refunded ? '1' : '0',
            'amount' => $this->amount,
            'method' => $this->method,
        ];
    }
}
