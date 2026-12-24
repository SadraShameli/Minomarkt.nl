<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class DrawingLabel
{
    public function __construct(
        public string $drawing,
        public string $motion,
        public string $label,
    ) {
    }
}
