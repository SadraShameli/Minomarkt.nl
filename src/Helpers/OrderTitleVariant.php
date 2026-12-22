<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class OrderTitleVariant
{
    public function __construct(
        public string $text,
        public int $fitsFrom,
        public int $fitsUntil,
    ) {
    }
}
