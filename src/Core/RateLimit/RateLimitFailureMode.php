<?php

declare(strict_types=1);

namespace App\Core\RateLimit;

enum RateLimitFailureMode: string
{
    case Open = 'open';
    case Closed = 'closed';

    public function blocks(): bool
    {
        return $this === self::Closed;
    }
}
