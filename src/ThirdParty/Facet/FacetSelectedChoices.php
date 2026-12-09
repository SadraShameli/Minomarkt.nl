<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

final class FacetSelectedChoices
{
    /**
     * @return list<FacetSelectedChoice>
     */
    public static function forFacet(string $facetName): array
    {
        if (!function_exists('FWP')) {
            return [];
        }

        $values = FWP()->request->url_vars[$facetName] ?? [];
        $selected = is_array($values) ? array_values(array_filter($values, static fn (mixed $value): bool => is_string($value) && $value !== '')) : [];
        if ($selected === []) {
            return [];
        }

        global $wpdb;

        $placeholders = implode(',', array_fill(0, count($selected), '%s'));
        $sql = $wpdb->prepare(
            "SELECT facet_value, facet_display_value FROM {$wpdb->prefix}facetwp_index WHERE facet_name = %s AND facet_value IN ({$placeholders}) GROUP BY facet_value, facet_display_value",
            $facetName,
            ...$selected,
        );
        $rows = $wpdb->get_results((string) $sql);

        $labels = [];
        foreach (is_array($rows) ? $rows : [] as $row) {
            if (is_object($row) && isset($row->facet_value, $row->facet_display_value)) {
                $labels[(string) $row->facet_value] = (string) $row->facet_display_value;
            }
        }

        $choices = [];
        foreach ($selected as $value) {
            if (isset($labels[$value])) {
                $choices[] = new FacetSelectedChoice($value, $labels[$value]);
            }
        }

        return $choices;
    }
}
