<?php

declare(strict_types=1);

namespace App\Catalogue;

final readonly class CatalogueFilterOption
{
    public function __construct(
        public string $slug,
        public string $name,
        public bool $isChosen,
        public bool $isFolded = false,
    ) {
    }
}
