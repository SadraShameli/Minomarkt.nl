<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

final readonly class BookablePickupSlot
{
    public function __construct(
        public \DateTimeImmutable $start,
        public \DateTimeImmutable $end,
        public int $remaining,
        public int $capacity,
    ) {
    }

    public function availability(): SlotAvailability
    {
        return $this->remaining > 0 ? SlotAvailability::Offered : SlotAvailability::Full;
    }
}
