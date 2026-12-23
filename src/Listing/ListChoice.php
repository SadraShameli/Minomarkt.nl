<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class ListChoice
{
    public function __construct(
        public string $value,
        public string $label,
        public string $url,
        public bool $isActive,
        public bool $isAvailable = true,
        public ?int $count = null,
    ) {
    }
}
