<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionOutcome;

final readonly class OrderNoteAddOutcome implements AdminActionOutcome
{
    public function __construct(
        public int $orderId,
        public int $characters,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'order_id' => (string) $this->orderId,
            'characters' => (string) $this->characters,
        ];
    }
}
