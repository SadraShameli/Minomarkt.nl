<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final readonly class LedgerReconciliationResult
{
    /**
     * @param list<LoyaltyEntry> $entries
     */
    public function __construct(
        public int $redeemedPointsDelta,
        public int $earnedPointsDelta,
        public bool $redemptionShortfall,
        public int $availablePointsAtShortfall,
        public int $pointsNeeded = 0,
        public array $entries = [],
        public LedgerReconciliationStatus $status = LedgerReconciliationStatus::Settled,
        public int $balanceAfter = 0,
    ) {
    }

    public static function noop(): self
    {
        return new self(0, 0, false, 0);
    }

    public static function lockUnavailable(): self
    {
        return new self(0, 0, false, 0, status: LedgerReconciliationStatus::LockUnavailable);
    }

    public static function failed(): self
    {
        return new self(0, 0, false, 0, status: LedgerReconciliationStatus::Failed);
    }

    public function changed(): bool
    {
        return $this->entries !== [];
    }

    public function isSettled(): bool
    {
        return $this->status === LedgerReconciliationStatus::Settled;
    }
}
