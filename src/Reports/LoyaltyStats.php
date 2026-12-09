<?php

declare(strict_types=1);

namespace App\Reports;

final readonly class LoyaltyStats
{
    /**
     * @param list<LoyaltyTypeTotal>       $periodTotals
     * @param list<LoyaltyCustomerBalance> $topCustomers
     */
    public function __construct(
        public \DateTimeImmutable $since,
        public array $periodTotals,
        public int $outstandingPoints,
        public int $customersWithBalance,
        public array $topCustomers,
        public int $unmigratedLedgers,
    ) {
    }

    public function periodEntries(): int
    {
        return array_sum(array_map(static fn (LoyaltyTypeTotal $total): int => $total->entries, $this->periodTotals));
    }
}
