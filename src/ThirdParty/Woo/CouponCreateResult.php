<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

final readonly class CouponCreateResult
{
    public function __construct(
        public CouponCreateStatus $status,
        public string $code,
        public ?int $couponId = null,
    ) {
    }

    public function isCreated(): bool
    {
        return $this->status === CouponCreateStatus::Created;
    }

    public function message(): string
    {
        return $this->status->message($this->code);
    }
}
