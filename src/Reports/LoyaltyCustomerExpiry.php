<?php

declare(strict_types=1);

namespace App\Reports;

use App\ThirdParty\Loyalty\LoyaltyExpiryPreview;

final readonly class LoyaltyCustomerExpiry
{
    public function __construct(public int $userId, public string $displayName, public LoyaltyExpiryPreview $expiry)
    {
    }
}
