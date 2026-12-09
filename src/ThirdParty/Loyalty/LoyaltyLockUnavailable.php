<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final class LoyaltyLockUnavailable extends \RuntimeException
{
    public static function forCustomer(int $userId): self
    {
        return new self(sprintf('The Mino Punten ledger of user %d is locked by another request.', $userId));
    }
}
