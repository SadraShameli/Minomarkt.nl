<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class ListSearch
{
    public function __construct(
        public string $parameter,
        public string $value,
        public string $placeholder,
    ) {
    }
}
