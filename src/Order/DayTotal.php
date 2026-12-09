<?php

declare(strict_types=1);

namespace App\Order;

final readonly class DayTotal
{
    public function __construct(
        public \DateTimeImmutable $day,
        public int $count,
        public float $revenue,
    ) {
    }

    public function add(float $revenue): self
    {
        return new self($this->day, $this->count + 1, $this->revenue + $revenue);
    }
}
