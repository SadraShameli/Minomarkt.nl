<?php

declare(strict_types=1);

namespace App\Product;

use App\ThirdParty\Woo\HiddenDefaultProductCategory;

final class DishCategories
{
    /** @var array<string, CategoryKind|null>|null */
    private static ?array $kinds = null;

    /**
     * @return list<\WP_Term>
     */
    public static function top(): array
    {
        $default = HiddenDefaultProductCategory::defaultTerm()?->term_id;

        return array_values(array_filter(
            self::terms(['hide_empty' => true, 'parent' => 0]),
            static fn (\WP_Term $term): bool => $term->term_id !== $default,
        ));
    }

    public static function kindOf(string $slug): ?CategoryKind
    {
        if (self::$kinds === null) {
            self::$kinds = [];
            foreach (self::terms(['hide_empty' => false]) as $term) {
                self::$kinds[$term->slug] = CategoryKind::tryFrom(CategoryField::Kind->text($term));
            }
        }

        return self::$kinds[$slug] ?? null;
    }

    public static function rootId(\WP_Term $term): int
    {
        $ancestors = $term->parent > 0 ? get_ancestors($term->term_id, $term->taxonomy, 'taxonomy') : [];

        return array_last($ancestors) ?? $term->term_id;
    }

    /**
     * @param array<string, mixed> $query
     * @return list<\WP_Term>
     */
    private static function terms(array $query): array
    {
        $terms = get_terms(['taxonomy' => ProductTaxonomy::Category->value, 'orderby' => 'menu_order', ...$query]);

        return is_array($terms) ? array_values(array_filter($terms, static fn (mixed $term): bool => $term instanceof \WP_Term)) : [];
    }
}
