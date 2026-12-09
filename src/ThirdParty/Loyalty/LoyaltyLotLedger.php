<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final class LoyaltyLotLedger
{
    /** @var list<LoyaltyLot> */
    private array $lots = [];

    /** @var array<int, list<LoyaltyConsumption>> */
    private array $redemptions = [];

    private int $debt = 0;

    public static function fromAccount(LoyaltyAccount $account): self
    {
        $ledger = new self();
        $entries = $account->entries();
        usort($entries, static fn (LoyaltyEntry $a, LoyaltyEntry $b): int => strcmp($a->date, $b->date) ?: (($a->postId ?? PHP_INT_MAX) <=> ($b->postId ?? PHP_INT_MAX)));
        foreach ($entries as $entry) {
            $ledger->apply($entry);
        }

        return $ledger;
    }

    public function expiringBy(string $at): int
    {
        $points = 0;
        foreach ($this->lots as $lot) {
            if ($lot->expiresBy($at)) {
                $points += $lot->remaining();
            }
        }

        return $points;
    }

    public function nextExpiryDate(): ?string
    {
        $next = null;
        foreach ($this->lots as $lot) {
            $date = $lot->entry->expiresAt;
            if ($lot->remaining() > 0 && $date !== null && ($next === null || $date < $next)) {
                $next = $date;
            }
        }

        return $next;
    }

    private function apply(LoyaltyEntry $entry): self
    {
        return match ($entry->type) {
            LedgerEntryType::Earned => $this->credit($entry),
            LedgerEntryType::ManualAdjustment => $entry->points >= 0 ? $this->credit($entry) : $this->adjustDown($entry),
            LedgerEntryType::Redeemed => $this->redeem($entry),
            LedgerEntryType::Reversed => $this->reverse($entry),
            LedgerEntryType::Expired => $this->expire($entry),
            LedgerEntryType::Restored => $this->restore($entry),
        };
    }

    private function credit(LoyaltyEntry $entry): self
    {
        if ($entry->points < 0) {
            throw LoyaltyAllocationMismatch::forEntry($entry);
        }
        $debtPaid = min($this->debt, $entry->points);
        $this->debt -= $debtPaid;
        $this->lots[] = new LoyaltyLot($entry, $entry->points - $debtPaid);

        return $this;
    }

    private function adjustDown(LoyaltyEntry $entry): self
    {
        $this->debt += $this->consume(-$entry->points, $this->lots);

        return $this;
    }

    private function redeem(LoyaltyEntry $entry): self
    {
        if ($entry->points > 0) {
            throw LoyaltyAllocationMismatch::forEntry($entry);
        }
        $this->debt += $this->consume(-$entry->points, $this->lots, $entry->orderId);

        return $this;
    }

    private function reverse(LoyaltyEntry $entry): self
    {
        if ($entry->points > 0) {
            throw LoyaltyAllocationMismatch::forEntry($entry);
        }
        $own = array_values(array_filter($this->lots, static fn (LoyaltyLot $lot): bool => $lot->earnedFor($entry->orderId)));
        $left = $this->consume(-$entry->points, $own);
        $this->debt += $this->consume($left, $this->lots);

        return $this;
    }

    private function expire(LoyaltyEntry $entry): self
    {
        $eligible = array_values(array_filter($this->lots, static fn (LoyaltyLot $lot): bool => $lot->expiresBy($entry->date)));
        if ($entry->points > 0 || $this->consume(-$entry->points, $eligible) > 0) {
            throw LoyaltyAllocationMismatch::forEntry($entry);
        }

        return $this;
    }

    /** @param list<LoyaltyLot> $lots */
    private function consume(int $points, array $lots, ?int $redemptionOrder = null): int
    {
        foreach ($lots as $lot) {
            if ($points <= 0) {
                break;
            }
            $consumed = $lot->consume($points);
            $points -= $consumed;
            if ($redemptionOrder !== null && $consumed > 0) {
                $this->redemptions[$redemptionOrder][] = new LoyaltyConsumption($lot, $consumed);
            }
        }

        return $points;
    }

    private function restore(LoyaltyEntry $entry): self
    {
        if ($entry->points < 0) {
            throw LoyaltyAllocationMismatch::forEntry($entry);
        }
        $points = $entry->points;
        foreach (array_reverse($this->redemptions[$entry->orderId] ?? []) as $consumption) {
            $points -= $consumption->restore($points);
            if ($points === 0) {
                return $this;
            }
        }
        if ($points > 0) {
            throw LoyaltyAllocationMismatch::forEntry($entry);
        }

        return $this;
    }
}
