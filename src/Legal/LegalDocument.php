<?php

declare(strict_types=1);

namespace App\Legal;

final readonly class LegalDocument
{
    /**
     * @param list<LegalSection> $sections
     */
    public function __construct(
        public string $introduction,
        public string $body,
        public array $sections,
        public ?LegalSection $consent,
        public LegalDrawing $drawing,
    ) {
    }
}
