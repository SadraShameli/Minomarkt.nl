<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Admin\Action\AdminActionOutcome;

final readonly class PickupCloseOutcome implements AdminActionOutcome
{
    /**
     * @param list<int> $bookedOrderIds
     */
    public function __construct(
        public \DateTimeImmutable $date,
        public array $bookedOrderIds,
        public bool $alreadyClosed,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'date' => $this->date->format('Y-m-d'),
            'booked_order_ids' => implode(',', $this->bookedOrderIds),
            'already_closed' => $this->alreadyClosed ? '1' : '0',
        ];
    }
}
