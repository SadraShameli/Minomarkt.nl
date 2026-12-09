<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final readonly class OrderLedgerPosition
{
    public function __construct(
        public int $committed,
        public int $commitmentPeak,
        public int $earned,
        public int $earnedPeak,
        public int $initialRedemption = 0,
    ) {
    }

    public static function of(LoyaltyAccount $account, int $orderId): self
    {
        $committed = 0;
        $commitmentPeak = 0;
        $earned = 0;
        $earnedPeak = 0;
        $initialRedemption = 0;

        foreach ($account->entries() as $entry) {
            if ($entry->orderId !== $orderId) {
                continue;
            }

            if ($initialRedemption === 0 && $entry->type === LedgerEntryType::Redeemed) {
                $initialRedemption = -$entry->points;
            }

            if (in_array($entry->type, [LedgerEntryType::Redeemed, LedgerEntryType::Restored], true)) {
                $committed -= $entry->points;
                $commitmentPeak = max($commitmentPeak, $committed);
            } elseif (in_array($entry->type, [LedgerEntryType::Earned, LedgerEntryType::Reversed], true)) {
                $earned += $entry->points;
                $earnedPeak = max($earnedPeak, $earned);
            }
        }

        return new self(max(0, $committed), $commitmentPeak, max(0, $earned), $earnedPeak, max(0, $initialRedemption));
    }

    public function isEmpty(): bool
    {
        return $this->committed === 0 && $this->earned === 0;
    }
}
