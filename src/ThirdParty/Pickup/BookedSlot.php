<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

final readonly class BookedSlot
{
    public function __construct(
        public int $orderId,
        public int $start,
        public int $end,
    ) {
    }

    public function startsBetween(int $from, int $until): bool
    {
        return $this->start >= $from && $this->start < $until;
    }

    public function overlaps(int $from, int $until): bool
    {
        return $this->start < $until && $this->end > $from;
    }
}
