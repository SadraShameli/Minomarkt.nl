<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final class LoyaltyConsumption
{
    public function __construct(
        private readonly LoyaltyLot $lot,
        private int $restorable,
    ) {
    }

    public function restore(int $points): int
    {
        $restored = min($this->restorable, $points);
        $this->restorable -= $restored;
        $this->lot->restore($restored);

        return $restored;
    }
}
