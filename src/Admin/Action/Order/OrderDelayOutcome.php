<?php

declare(strict_types=1);

namespace App\Admin\Action\Order;

use App\Admin\Action\AdminActionOutcome;
use App\ThirdParty\Notifications\Sms\SmsOutcome;

final readonly class OrderDelayOutcome implements AdminActionOutcome
{
    public function __construct(
        public int $orderId,
        public ?\DateTimeImmutable $newStart,
        public ?SmsOutcome $sms,
    ) {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'order_id' => (string) $this->orderId,
            'new_start' => $this->newStart?->format('Y-m-d H:i') ?? '',
            'sms' => $this->sms->value ?? '',
        ];
    }
}
