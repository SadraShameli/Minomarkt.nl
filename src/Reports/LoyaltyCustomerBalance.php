<?php

declare(strict_types=1);

namespace App\Reports;

final readonly class LoyaltyCustomerBalance
{
    public function __construct(
        public int $userId,
        public string $displayName,
        public int $points,
    ) {
    }
}
