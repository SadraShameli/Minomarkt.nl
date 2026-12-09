<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final readonly class LoyaltyExpiryPreview
{
    public function __construct(public \DateTimeImmutable $at, public int $points)
    {
    }
}
