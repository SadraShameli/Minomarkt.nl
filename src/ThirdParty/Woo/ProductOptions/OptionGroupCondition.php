<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class OptionGroupCondition
{
    /**
     * @param array<int, string> $optionSlugs
     */
    public function __construct(
        public string $groupKey,
        public array $optionSlugs,
    ) {
    }

    /**
     * @param array<int, string> $selected
     */
    public function matches(array $selected): bool
    {
        return array_intersect($selected, $this->optionSlugs) !== [];
    }

    /**
     * @return array{groupKey: string, optionSlugs: array<int, string>}
     */
    public function toArray(): array
    {
        return [
            'groupKey' => $this->groupKey,
            'optionSlugs' => $this->optionSlugs,
        ];
    }
}
