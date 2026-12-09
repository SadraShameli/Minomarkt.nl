<?php

declare(strict_types=1);

namespace App\Admin\Action\Loyalty;

use App\Admin\Action\AdminActionOutcome;
use App\Customer\Points\PointsAdjustmentResult;

final readonly class LoyaltyAdjustOutcome implements AdminActionOutcome
{
    public function __construct(
        public LoyaltyAdjustInput $input,
        public PointsAdjustmentResult $result,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'status' => $this->result->status->value,
            'user_id' => (string) $this->input->userId,
            'delta' => $this->input->signedDelta(),
            'reason' => $this->input->reason,
            'reference' => $this->input->reference,
            'balance_before' => (string) $this->result->balanceBefore,
            'balance_after' => (string) $this->result->balanceAfter,
            'entry_id' => (string) ($this->result->entryId ?? 0),
        ];
    }
}
