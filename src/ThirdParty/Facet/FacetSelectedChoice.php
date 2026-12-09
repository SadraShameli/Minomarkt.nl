<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

final readonly class FacetSelectedChoice
{
    public function __construct(
        public string $value,
        public string $label,
    ) {
    }
}
