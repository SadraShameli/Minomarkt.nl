<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class ResolvedOptionGroup
{
    /**
     * @param array<int, ResolvedOption> $options
     */
    public function __construct(
        public readonly int $id,
        public readonly string $key,
        public readonly string $label,
        public readonly string $helpText,
        public readonly SelectionType $selectionType,
        public readonly bool $isRequired,
        public readonly int $minSelections,
        public readonly int $maxSelections,
        public readonly array $options,
        public readonly ?OptionGroupCondition $condition = null,
    ) {
    }

    /**
     * @return array{
     *     id: int,
     *     key: string,
     *     label: string,
     *     helpText: string,
     *     selectionType: string,
     *     isRequired: bool,
     *     minSelections: int,
     *     maxSelections: int,
     *     options: array<int, array<string, mixed>>,
     *     condition: array{groupKey: string, optionSlugs: array<int, string>}|null
     * }
     */
    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'key' => $this->key,
            'label' => $this->label,
            'helpText' => $this->helpText,
            'selectionType' => $this->selectionType->value,
            'isRequired' => $this->isRequired,
            'minSelections' => $this->minSelections,
            'maxSelections' => $this->maxSelections,
            'options' => array_map(static fn (ResolvedOption $o): array => $o->toArray(), $this->options),
            'condition' => $this->condition?->toArray(),
        ];
    }
}
