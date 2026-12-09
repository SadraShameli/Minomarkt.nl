<?php

declare(strict_types=1);

namespace App\Customer\Points;

enum PointsAdjustmentStatus: string
{
    case Applied = 'applied';

    case Duplicate = 'duplicate';

    case InsufficientBalance = 'insufficient_balance';

    case UnknownCustomer = 'unknown_customer';

    case Invalid = 'invalid';

    case Busy = 'busy';

    public function isApplied(): bool
    {
        return $this === self::Applied;
    }
}
