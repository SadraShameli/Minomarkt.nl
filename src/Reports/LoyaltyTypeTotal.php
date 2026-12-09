<?php

declare(strict_types=1);

namespace App\Reports;

use App\ThirdParty\Loyalty\LedgerEntryType;

final readonly class LoyaltyTypeTotal
{
    public function __construct(
        public LedgerEntryType $type,
        public int $points,
        public int $entries,
    ) {
    }
}
