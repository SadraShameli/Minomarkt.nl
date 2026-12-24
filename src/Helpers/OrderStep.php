<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class OrderStep
{
    public function __construct(
        public string $label,
        public string $statusLabel,
        public string $drawing,
        public string $date,
        public bool $isComplete,
        public bool $isCurrent,
        public bool $isFinal,
    ) {
    }
}
