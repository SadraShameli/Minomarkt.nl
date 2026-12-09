<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

final readonly class GravityFormsMappingDecision
{
    public function __construct(
        public GravityFormsMappingRule $rule,
        public ?int $pinnedFormId = null,
    ) {
    }

    public function isPinned(): bool
    {
        return $this->pinnedFormId !== null;
    }
}
