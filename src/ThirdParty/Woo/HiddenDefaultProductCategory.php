<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;

final class HiddenDefaultProductCategory implements Bootable
{
    private const TAXONOMY = 'product_cat';

    private const FACET_SOURCE = 'tax/product_cat';

    private const ADMIN_PATH = '/wp-admin/';

    private static ?\WP_Term $defaultTerm = null;

    private static bool $resolved = false;

    public function boot(): void
    {
        add_filter('facetwp_index_row', [$this, 'skipFacetRow']);

        if (!self::isFrontendRequest()) {
            return;
        }

        add_filter('get_the_terms', [$this, 'filterPostTerms'], 10, 3);
        add_filter('wp_get_object_terms', [$this, 'filterObjectTerms'], 10, 4);
        add_filter('get_terms_args', [$this, 'excludeFromTermQueries'], 10, 2);
        add_action('template_redirect', [$this, 'redirectArchive']);
    }

    public function skipFacetRow(mixed $params): mixed
    {
        if (!is_array($params) || ($params['facet_source'] ?? '') !== self::FACET_SOURCE) {
            return $params;
        }

        $default = self::defaultTerm();
        $termId = $params['term_id'] ?? 0;

        return $default !== null && is_numeric($termId) && (int) $termId === $default->term_id ? false : $params;
    }

    public function filterPostTerms(mixed $terms, mixed $postId, mixed $taxonomy): mixed
    {
        if ($taxonomy !== self::TAXONOMY || !is_array($terms)) {
            return $terms;
        }

        $default = self::defaultTerm();
        if ($default === null) {
            return $terms;
        }

        return array_values(array_filter(
            $terms,
            static fn (mixed $term): bool => !$term instanceof \WP_Term || $term->term_id !== $default->term_id,
        ));
    }

    public function filterObjectTerms(mixed $terms, mixed $objectIds, mixed $taxonomies, mixed $args): mixed
    {
        if (!is_array($terms) || !in_array(self::TAXONOMY, (array) $taxonomies, true)) {
            return $terms;
        }

        $default = self::defaultTerm();
        if ($default === null) {
            return $terms;
        }

        $requested = is_array($args) && is_string($args['fields'] ?? null) ? $args['fields'] : '';
        $fields = TermQueryFields::tryFrom($requested) ?? TermQueryFields::All;

        $kept = [];
        foreach ($terms as $key => $term) {
            if (!self::isDefault($term, $key, $fields, $default)) {
                $kept[$key] = $term;
            }
        }

        return $fields->isKeyedById() ? $kept : array_values($kept);
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    public function excludeFromTermQueries(array $args, mixed $taxonomies): array
    {
        if (!in_array(self::TAXONOMY, (array) $taxonomies, true) || !empty($args['include'])) {
            return $args;
        }

        $default = self::defaultTerm();
        if ($default === null) {
            return $args;
        }

        $exclude = $args['exclude'] ?? [];
        $args['exclude'] = array_merge(wp_parse_id_list(is_array($exclude) || is_string($exclude) ? $exclude : []), [$default->term_id]);

        return $args;
    }

    public function redirectArchive(): void
    {
        $default = self::defaultTerm();
        if ($default === null || get_query_var(self::TAXONOMY) !== $default->slug) {
            return;
        }

        wp_safe_redirect((string) wc_get_page_permalink('shop'), 301);
        exit;
    }

    private static function isDefault(mixed $term, int|string $key, TermQueryFields $fields, \WP_Term $default): bool
    {
        return match ($fields) {
            TermQueryFields::All, TermQueryFields::AllWithObjectId => $term instanceof \WP_Term && $term->term_id === $default->term_id,
            TermQueryFields::Ids => is_numeric($term) && (int) $term === $default->term_id,
            TermQueryFields::TermTaxonomyIds => is_numeric($term) && (int) $term === $default->term_taxonomy_id,
            TermQueryFields::Names => $term === $default->name,
            TermQueryFields::Slugs => $term === $default->slug,
            TermQueryFields::IdToName, TermQueryFields::IdToSlug, TermQueryFields::IdToParent => (int) $key === $default->term_id,
        };
    }

    public static function defaultTerm(): ?\WP_Term
    {
        if (!self::$resolved) {
            self::$resolved = true;
            $term = get_term((int) get_option('default_product_cat'), self::TAXONOMY);
            self::$defaultTerm = $term instanceof \WP_Term ? $term : null;
        }

        return self::$defaultTerm;
    }

    private static function isFrontendRequest(): bool
    {
        if ((defined('WP_CLI') && WP_CLI) || wp_doing_cron()) {
            return false;
        }

        if (!is_admin()) {
            return true;
        }

        return wp_doing_ajax() && !str_contains((string) wp_get_raw_referer(), self::ADMIN_PATH);
    }
}
