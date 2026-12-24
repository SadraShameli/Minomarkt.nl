<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Addresses\CategoryAddress;
use RuntimeException;

final readonly class CategorySettingsStep implements ContentUpgradeStep
{
    public function name(): string
    {
        return 'category-settings';
    }

    public function pending(): array
    {
        $pending = [];
        foreach (self::terms() as $slug => $term) {
            $values = self::missing(CategoryToday::from($slug), $term);
            if ($values !== []) {
                $pending[] = sprintf('%s: %s', $term->name, (string) wp_json_encode($values, JSON_UNESCAPED_UNICODE));
            }
        }

        return $pending;
    }

    public function run(): void
    {
        foreach (self::terms() as $slug => $term) {
            foreach (self::missing(CategoryToday::from($slug), $term) as $name => $value) {
                $field = acf_get_field($name);
                if (!is_array($field) || update_field((string) $field['key'], $value, 'term_' . $term->term_id) === false) {
                    throw new RuntimeException(sprintf('The field "%s" of category "%s" was not saved.', $name, $term->name));
                }
            }
        }
    }

    /**
     * @return array<string, int|string|list<string>>
     */
    private static function missing(CategoryToday $category, \WP_Term $term): array
    {
        return array_filter(
            $category->values(),
            static fn (string $name): bool => !metadata_exists('term', $term->term_id, $name),
            ARRAY_FILTER_USE_KEY,
        );
    }

    /**
     * @return array<string, \WP_Term>
     */
    private static function terms(): array
    {
        $terms = [];
        $absent = [];
        foreach (CategoryToday::cases() as $category) {
            $term = CategoryAddress::find($category->value);
            if ($term !== null) {
                $terms[$category->value] = $term;
            } else {
                $absent[] = $category->value;
            }
        }

        if ($absent !== []) {
            throw new RuntimeException(sprintf('These categories are missing: %s.', implode(', ', $absent)));
        }

        return $terms;
    }
}
