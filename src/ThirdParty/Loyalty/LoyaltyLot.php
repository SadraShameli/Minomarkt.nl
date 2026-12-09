<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final class LoyaltyLot
{
    public function __construct(
        public readonly LoyaltyEntry $entry,
        private int $remaining,
    ) {
    }

    public function remaining(): int
    {
        return $this->remaining;
    }

    public function consume(int $points): int
    {
        $consumed = min($this->remaining, $points);
        $this->remaining -= $consumed;

        return $consumed;
    }

    public function restore(int $points): void
    {
        $this->remaining += $points;
    }

    public function expiresBy(string $at): bool
    {
        return $this->entry->expiresAt !== null && $this->entry->expiresAt <= $at;
    }

    public function earnedFor(int $orderId): bool
    {
        return $this->entry->type === LedgerEntryType::Earned && $this->entry->orderId === $orderId;
    }
}
