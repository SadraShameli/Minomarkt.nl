<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final readonly class OrderLedgerTarget
{
    public function __construct(
        public int $redeemed,
        public int $earned,
        public int $entitlement,
    ) {
    }

    public function isMetBy(OrderLedgerPosition $position): bool
    {
        return $this->redeemed === $position->committed && $this->earned === $position->earned;
    }
}
