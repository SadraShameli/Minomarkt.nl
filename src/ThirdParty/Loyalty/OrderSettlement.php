<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final readonly class OrderSettlement
{
    public function __construct(
        public OrderLifecycleState $state,
        public bool $isPaid,
        public float $refundedFraction,
    ) {
    }

    public function forcesZeroRedemption(): bool
    {
        return $this->state->forcesZeroRedemption();
    }

    public function forfeitsEarning(): bool
    {
        return $this->state->forfeitsEarning();
    }

    public function isFulfilled(): bool
    {
        return $this->state === OrderLifecycleState::Fulfilled;
    }

    public function retainedFraction(): float
    {
        return 1.0 - $this->refundedFraction;
    }
}
