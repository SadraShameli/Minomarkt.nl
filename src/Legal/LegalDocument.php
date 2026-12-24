<?php

declare(strict_types=1);

namespace App\Legal;

use App\Reading\TextSection;

final readonly class LegalDocument
{
    /**
     * @param list<TextSection> $sections
     */
    public function __construct(
        public string $introduction,
        public string $body,
        public array $sections,
        public ?TextSection $consent,
        public LegalDrawing $drawing,
    ) {
    }
}
