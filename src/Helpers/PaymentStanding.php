<?php

declare(strict_types=1);

namespace App\Helpers;

enum PaymentStanding: string
{
    case Settled = 'settled';
    case Payable = 'payable';
    case Awaited = 'awaited';
    case Paused = 'paused';
    case Unconfirmed = 'unconfirmed';
    case Closed = 'closed';

    public function isStuck(): bool
    {
        return match ($this) {
            self::Paused, self::Unconfirmed, self::Closed => true,
            self::Settled, self::Payable, self::Awaited => false,
        };
    }

    public function needsNewOrder(): bool
    {
        return $this === self::Unconfirmed || $this === self::Closed;
    }
}
