<?php

declare(strict_types=1);

namespace App\Admin\Action\Coupon;

use App\Admin\Action\AdminActionOutcome;
use App\ThirdParty\Woo\CouponDeactivateStatus;

final readonly class CouponDeactivateOutcome implements AdminActionOutcome
{
    public function __construct(public CouponDeactivateStatus $status, private CouponDeactivateInput $input)
    {
    }

    /** @return array<string, string> */
    public function auditFields(): array
    {
        return [
            'status' => $this->status->value,
            'coupon_id' => (string) $this->input->couponId,
            'code' => $this->input->code,
        ];
    }
}
