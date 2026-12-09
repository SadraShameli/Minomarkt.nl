<?php

declare(strict_types=1);

namespace App\Admin\Action\Coupon;

use App\Admin\Action\AdminActionOutcome;
use App\ThirdParty\Woo\CouponCreateStatus;

final readonly class CouponCreateOutcome implements AdminActionOutcome
{
    public function __construct(
        public CouponCreateStatus $status,
        public CouponCreateInput $input,
        public ?int $couponId,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        $request = $this->input->jsonSerialize();

        return [
            'status' => $this->status->value,
            'coupon_id' => (string) ($this->couponId ?? 0),
            'code' => $request['code'],
            'type' => $request['type'],
            'amount' => $request['amount'],
            'usage_limit' => (string) ($request['usageLimit'] ?? ''),
            'valid_until' => $request['validUntil'] ?? '',
            'minimum_spend' => $request['minimumSpend'] ?? '',
        ];
    }
}
