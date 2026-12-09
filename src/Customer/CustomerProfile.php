<?php

declare(strict_types=1);

namespace App\Customer;

use App\Order\Order;
use App\ThirdParty\Loyalty\LoyaltyEntry;
use App\ThirdParty\Loyalty\LoyaltyExpiryPreview;

final readonly class CustomerProfile
{
    /**
     * @param list<LoyaltyEntry> $pointEntries
     */
    public function __construct(
        public int $userId,
        public string $name,
        public string $email,
        public string $phone,
        public ?\DateTimeImmutable $memberSince,
        public int $orderCount,
        public ?Order $lastOrder,
        public bool $loyaltyEnabled,
        public int $balance,
        public int $pendingPoints,
        public array $pointEntries,
        public ?LoyaltyExpiryPreview $nextExpiry,
        public bool $expiryAvailable,
    ) {
    }
}
