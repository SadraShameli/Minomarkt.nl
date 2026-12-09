<?php

declare(strict_types=1);

namespace App\ServiceArea;

final readonly class AreaSection
{
    /**
     * @param list<ServiceArea> $areas
     */
    public function __construct(
        public string $title,
        public string $description,
        public array $areas,
        public bool $linksToHub,
    ) {
    }
}
