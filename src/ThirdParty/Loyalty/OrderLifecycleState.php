<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum OrderLifecycleState
{
    case Open;
    case Fulfilled;
    case Refunded;
    case NoShowPaid;
    case NoShowUnpaid;
    case EndedUnpaid;
    case Voided;

    public function forcesZeroRedemption(): bool
    {
        return match ($this) {
            self::Refunded, self::NoShowUnpaid, self::EndedUnpaid, self::Voided => true,
            self::Open, self::Fulfilled, self::NoShowPaid => false,
        };
    }

    public function forfeitsEarning(): bool
    {
        return match ($this) {
            self::NoShowPaid, self::NoShowUnpaid, self::Voided => true,
            self::Open, self::Fulfilled, self::Refunded, self::EndedUnpaid => false,
        };
    }
}
