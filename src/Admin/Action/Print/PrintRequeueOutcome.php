<?php

declare(strict_types=1);

namespace App\Admin\Action\Print;

use App\Admin\Action\AdminActionOutcome;

final readonly class PrintRequeueOutcome implements AdminActionOutcome
{
    public function __construct(
        public int $orderId,
        public bool $requeued,
        public bool $wasPending,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'order_id' => (string) $this->orderId,
            'requeued' => $this->requeued ? '1' : '0',
            'was_pending' => $this->wasPending ? '1' : '0',
        ];
    }
}
