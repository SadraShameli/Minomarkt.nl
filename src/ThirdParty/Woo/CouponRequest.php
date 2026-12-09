<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

final readonly class CouponRequest
{
    public function __construct(
        public string $code,
        public CouponType $type,
        public float $amount,
        public ?int $usageLimit,
        public ?\DateTimeImmutable $expiresAt,
        public ?float $minimumSpend,
        public string $description = '',
    ) {
    }
}
