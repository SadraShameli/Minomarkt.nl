<?php

declare(strict_types=1);

namespace App\Reading;

final readonly class TextSection
{
    public function __construct(
        public string $id,
        public string $title,
    ) {
    }
}
