<?php

declare(strict_types=1);

namespace App\Legal;

final readonly class LegalSection
{
    public function __construct(
        public string $id,
        public string $title,
    ) {
    }
}
