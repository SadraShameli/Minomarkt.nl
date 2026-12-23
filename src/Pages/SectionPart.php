<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class SectionPart
{
    /**
     * @param array<string, mixed> $context
     */
    public function __construct(
        public string $template,
        public array $context,
    ) {
    }
}
