<?php

declare(strict_types=1);

namespace App\Product;

final class IngredientTerms
{
    /** @var array<int, int>|null */
    private static ?array $parentRanks = null;

    /** @var array<int, int> */
    private static array $topParents = [];

    /**
     * @param array<int, \WP_Term> $terms
     *
     * @return array<int, \WP_Term>
     */
    public static function sortByParentOrder(array $terms): array
    {
        if ($terms === []) {
            return [];
        }

        $ranks = self::parentRanks();

        usort($terms, static function (\WP_Term $a, \WP_Term $b) use ($ranks): int {
            $rankA = $ranks[self::topParentId($a)] ?? PHP_INT_MAX;
            $rankB = $ranks[self::topParentId($b)] ?? PHP_INT_MAX;

            return ($rankA <=> $rankB) ?: strcasecmp($a->name, $b->name);
        });

        return $terms;
    }

    public static function topParentId(\WP_Term $term): int
    {
        if ($term->parent === 0) {
            return (int) $term->term_id;
        }

        return self::$topParents[$term->term_id] ??= (int) (array_last(get_ancestors($term->term_id, ProductTaxonomy::Ingredient->value)) ?? $term->parent);
    }

    /**
     * @return array<int, int>
     */
    private static function parentRanks(): array
    {
        if (self::$parentRanks !== null) {
            return self::$parentRanks;
        }

        $ids = get_terms([
            'taxonomy' => ProductTaxonomy::Ingredient->value,
            'parent' => 0,
            'hide_empty' => false,
            'orderby' => 'term_order',
            'fields' => 'ids',
        ]);

        self::$parentRanks = is_array($ids) ? array_flip(array_map('intval', $ids)) : [];

        return self::$parentRanks;
    }
}
