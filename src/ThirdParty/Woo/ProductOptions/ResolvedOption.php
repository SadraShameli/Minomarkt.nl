<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class ResolvedOption
{
    /**
     * @param array<int, int> $allergenIds
     */
    public function __construct(
        public readonly string $slug,
        public readonly string $label,
        public readonly string $description,
        public readonly float $priceDelta,
        public readonly bool $isDefault,
        public readonly bool $available,
        public readonly array $allergenIds,
        public readonly ?int $stockQuantity = null,
        public readonly ?int $ingredientTermId = null,
    ) {
    }

    /**
     * @return array{
     *     slug: string,
     *     label: string,
     *     description: string,
     *     priceDelta: float,
     *     isDefault: bool,
     *     available: bool,
     *     allergenIds: array<int, int>,
     *     stockQuantity: int|null,
     *     ingredientTermId: int|null
     * }
     */
    public function toArray(): array
    {
        return [
            'slug' => $this->slug,
            'label' => $this->label,
            'description' => $this->description,
            'priceDelta' => $this->priceDelta,
            'isDefault' => $this->isDefault,
            'available' => $this->available,
            'allergenIds' => $this->allergenIds,
            'stockQuantity' => $this->stockQuantity,
            'ingredientTermId' => $this->ingredientTermId,
        ];
    }

    /**
     * @return array{group: string, groupLabel: string, slug: string, label: string, priceDelta: float}
     */
    public function toCartSelection(ResolvedOptionGroup $group): array
    {
        return [
            'group' => $group->key,
            'groupLabel' => $group->label,
            'slug' => $this->slug,
            'label' => $this->label,
            'priceDelta' => $this->priceDelta,
        ];
    }
}
