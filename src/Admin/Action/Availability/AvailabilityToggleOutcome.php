<?php

declare(strict_types=1);

namespace App\Admin\Action\Availability;

use App\Admin\Action\AdminActionOutcome;
use App\Product\Availability\AvailabilityOutcome;

final readonly class AvailabilityToggleOutcome implements AdminActionOutcome
{
    public function __construct(
        public string $targetKey,
        public string $label,
        public bool $available,
        public AvailabilityOutcome $result,
        public bool $untilTomorrow,
    ) {
    }

    public function changed(): bool
    {
        return $this->result === AvailabilityOutcome::Changed;
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        return [
            'target' => $this->targetKey,
            'label' => $this->label,
            'available' => $this->available ? '1' : '0',
            'until_tomorrow' => $this->untilTomorrow ? '1' : '0',
            'result' => $this->result->value,
        ];
    }
}
