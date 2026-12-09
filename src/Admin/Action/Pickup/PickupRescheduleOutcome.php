<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Admin\Action\AdminActionOutcome;

final readonly class PickupRescheduleOutcome implements AdminActionOutcome
{
    public function __construct(
        public PickupRescheduleInput $input,
        public ?\DateTimeImmutable $previousStart,
        public bool $moved,
        public bool $overbooked,
        public string $refusal = '',
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'order_id' => (string) $this->input->orderId,
            'previous_start' => $this->previousStart?->format('Y-m-d H:i') ?? '',
            'new_start' => $this->input->start->format('Y-m-d H:i'),
            'force' => $this->input->force ? '1' : '0',
            'moved' => $this->moved ? '1' : '0',
            'overbooked' => $this->overbooked ? '1' : '0',
            'refusal' => $this->refusal,
        ];
    }
}
