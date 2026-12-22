<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class CateringStep
{
    public function __construct(
        public string $text,
        public Drawing $drawing,
    ) {
    }
}
