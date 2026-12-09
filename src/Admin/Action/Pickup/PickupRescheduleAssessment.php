<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Order\Order;

final readonly class PickupRescheduleAssessment
{
    private function __construct(
        public ?Order $order,
        public ?\DateTimeImmutable $end,
        public string $refusal,
        public int $remaining,
        public int $capacity,
    ) {
    }

    public static function refused(?Order $order, string $refusal): self
    {
        return new self($order, null, $refusal, 0, 0);
    }

    public static function allowed(Order $order, \DateTimeImmutable $end, int $remaining, int $capacity): self
    {
        return new self($order, $end, '', $remaining, $capacity);
    }

    public function isRefused(): bool
    {
        return $this->refusal !== '' || $this->order === null || $this->end === null;
    }

    public function isFull(): bool
    {
        return $this->remaining <= 0;
    }
}
