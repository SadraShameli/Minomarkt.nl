<?php

declare(strict_types=1);

namespace App\Homepage;

final readonly class HomeLink
{
    public function __construct(
        public string $title,
        public string $url,
    ) {
    }
}
