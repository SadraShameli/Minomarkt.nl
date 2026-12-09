<?php

declare(strict_types=1);

namespace App\Reports;

final readonly class LoyaltyExpiryReport
{
    /** @param list<LoyaltyCustomerExpiry> $customers */
    public function __construct(public array $customers, public int $unavailable, public bool $expiryEnabled)
    {
    }
}
