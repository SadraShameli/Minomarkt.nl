<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class OrderStep
{
    /**
     * @param list<string> $moment
     */
    public function __construct(
        public string $label,
        public string $drawing,
        public array $moment,
        public bool $isComplete,
        public bool $isCurrent,
        public bool $isFinal,
    ) {
    }
}
