<?php

declare(strict_types=1);

namespace App\Order;

final readonly class PaymentTotal
{
    public function __construct(
        public string $method,
        public int $count,
        public float $total,
    ) {
    }

    public function add(float $amount): self
    {
        return new self($this->method, $this->count + 1, $this->total + $amount);
    }
}
