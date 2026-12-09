<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionOutcome;

final readonly class PickupAllOutcome implements AdminActionOutcome
{
    /**
     * @param list<PickupAllSkip> $skipped
     * @param list<int>           $orderIds
     */
    public function __construct(
        public int $updated,
        public int $total,
        public array $skipped,
        public array $orderIds = [],
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'updated' => (string) $this->updated,
            'total' => (string) $this->total,
            'order_ids' => implode(',', $this->orderIds),
            'skipped' => implode('; ', array_map(static fn (PickupAllSkip $skip): string => $skip->describe(), $this->skipped)),
        ];
    }
}
