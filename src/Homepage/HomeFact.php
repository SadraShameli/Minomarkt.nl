<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Pages\Drawing;

final readonly class HomeFact
{
    public function __construct(
        public string $label,
        public Drawing $drawing,
        public string $description = '',
    ) {
    }
}
