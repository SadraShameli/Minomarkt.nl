<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Pages\Drawing;

final readonly class HomeStep
{
    public function __construct(
        public string $title,
        public string $text,
        public Drawing $drawing,
    ) {
    }
}
