<?php

declare(strict_types=1);

namespace App\Admin\Action\Pickup;

use App\Admin\Action\AdminActionOutcome;
use App\Order\PickupClosure;

final readonly class PickupReopenOutcome implements AdminActionOutcome
{
    public function __construct(public PickupReopenInput $input, public bool $archived)
    {
    }

    /** @return array<string, string> */
    public function auditFields(): array
    {
        return [
            'date' => $this->input->date->format(PickupClosure::DATE_FORMAT),
            'closure_id' => (string) $this->input->postId,
            'archived' => $this->archived ? '1' : '0',
        ];
    }
}
