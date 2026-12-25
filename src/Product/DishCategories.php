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
        return self::kinds()[$slug] ?? null;
    }

    /**
     * @return list<string>
     */
    public static function slugsOf(CategoryKind ...$kinds): array
    {
        return array_keys(array_filter(self::kinds(), static fn (?CategoryKind $kind): bool => in_array($kind, $kinds, true)));
    }

    /**
     * @param list<string> $slugs
     */
    public static function countLabel(int $count, array $slugs): string
    {
        $isDrinks = $slugs !== [] && array_all($slugs, static fn (string $slug): bool => self::kindOf($slug) === CategoryKind::Drinks);

        return match (true) {
            $count === 0 => $isDrinks ? __('Geen dranken', 'minomarkt') : __('Geen gerechten', 'minomarkt'),
            $isDrinks => sprintf(_n('%d drank', '%d dranken', $count, 'minomarkt'), $count),
            default => sprintf(_n('%d gerecht', '%d gerechten', $count, 'minomarkt'), $count),
        };
    }

    /**
     * @return array<string, CategoryKind|null>
     */
    private static function kinds(): array
    {
        if (self::$kinds === null) {
            self::$kinds = [];
            foreach (self::terms(['hide_empty' => false]) as $term) {
                self::$kinds[$term->slug] = CategoryKind::tryFrom(CategoryField::Kind->text($term));
            }
        }

        return self::$kinds;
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
