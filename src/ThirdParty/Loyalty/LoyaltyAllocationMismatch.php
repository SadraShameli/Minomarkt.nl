<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final class LoyaltyAllocationMismatch extends \RuntimeException
{
    public static function forEntry(LoyaltyEntry $entry): self
    {
        return new self(sprintf('Cannot reconstruct Mino Punten allocation for entry %d (%s, order %d). Review the ledger before expiring more points.', $entry->postId ?? 0, $entry->type->value, $entry->orderId));
    }
}
