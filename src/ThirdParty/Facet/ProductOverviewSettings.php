<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

final readonly class ProductOverviewSettings
{
    public const PRIORITY_CATEGORIES_FIELD = 'priority_categories';

    /**
     * @param array<string, bool> $toggles
     * @param list<int> $priorityCategoryIds
     */
    private function __construct(
        private array $toggles,
        public array $priorityCategoryIds,
    ) {
    }

    public static function defaults(): self
    {
        return new self([], []);
    }

    /**
     * @param array<array-key, mixed> $data
     */
    public static function fromBlockData(array $data): self
    {
        $toggles = [];
        foreach (ProductOverviewToggle::cases() as $toggle) {
            if (array_key_exists($toggle->value, $data)) {
                $toggles[$toggle->value] = (bool) $data[$toggle->value];
            }
        }

        $categories = $data[self::PRIORITY_CATEGORIES_FIELD] ?? [];

        return new self($toggles, self::normalizeIds(is_array($categories) ? $categories : []));
    }

    public function shows(ProductOverviewToggle $toggle): bool
    {
        return $this->toggles[$toggle->value] ?? true;
    }

    /**
     * @param array<array-key, mixed> $values
     * @return list<int>
     */
    private static function normalizeIds(array $values): array
    {
        $ids = [];
        foreach ($values as $value) {
            if (is_array($value) && isset($value['term_id'])) {
                $value = $value['term_id'];
            }

            $id = is_numeric($value) ? (int) $value : 0;
            if ($id > 0) {
                $ids[] = $id;
            }
        }

        return array_values(array_unique($ids));
    }
}
