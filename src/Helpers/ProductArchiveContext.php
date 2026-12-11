<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Product\ProductTaxonomy;

final class ProductArchiveContext
{
    public static function title(): ?string
    {
        return self::term()?->name;
    }

    public static function description(): ?string
    {
        $term = self::term();
        if ($term === null) {
            return null;
        }

        $description = trim(wpautop(wp_kses_post($term->description)));

        return $description !== '' ? $description : ProductTaxonomy::tryFrom($term->taxonomy)?->description($term->name);
    }

    public static function intro(): ?string
    {
        $description = self::description();
        if ($description === null) {
            return null;
        }

        $plain = HtmlText::plain($description);
        $sentence = preg_match('/^.+?[.!?](?=\s|$)/us', $plain, $match) === 1 ? $match[0] : $plain;

        return $sentence !== '' ? $sentence : null;
    }

    public static function heading(): ?string
    {
        $term = self::term();

        return $term === null ? null : ProductTaxonomy::tryFrom($term->taxonomy)?->heading($term->name);
    }

    public static function term(): ?\WP_Term
    {
        if (did_action('wp') > 0) {
            $term = get_queried_object();
            if ($term instanceof \WP_Term && ProductTaxonomy::tryFrom($term->taxonomy) !== null) {
                return $term;
            }
        }

        if (function_exists('FWP')) {
            $uri = FWP()->facet->http_params['uri'] ?? null;
            if (is_string($uri) && $uri !== '') {
                return self::fromPath($uri);
            }
        }

        $uri = $_SERVER['REQUEST_URI'] ?? '';

        return is_string($uri) ? self::fromPath($uri) : null;
    }

    public static function fromPath(string $uri): ?\WP_Term
    {
        $parsed = wp_parse_url($uri, PHP_URL_PATH);
        if (!is_string($parsed) || $parsed === '') {
            return null;
        }

        $path = trim($parsed, '/');
        $homePath = trim((string) wp_parse_url(home_url('/'), PHP_URL_PATH), '/');
        foreach (ProductTaxonomy::cases() as $type) {
            $taxonomy = get_taxonomy($type->value);
            $rewrite = $taxonomy instanceof \WP_Taxonomy ? $taxonomy->rewrite : false;
            if (!is_array($rewrite) || !is_string($rewrite['slug'] ?? null)) {
                continue;
            }

            $prefix = trim($homePath . '/' . $rewrite['slug'], '/') . '/';
            if (!str_starts_with($path, $prefix)) {
                continue;
            }

            $term = get_term_by('slug', basename($path), $type->value);
            if (!$term instanceof \WP_Term) {
                continue;
            }

            $link = get_term_link($term);
            if (is_string($link) && trim((string) wp_parse_url($link, PHP_URL_PATH), '/') === $path) {
                return $term;
            }
        }

        return null;
    }

    /**
     * @return array{taxonomy: string, field: string, terms: list<int>, include_children: bool}
     */
    public static function constraint(\WP_Term $term): array
    {
        $taxonomy = get_taxonomy($term->taxonomy);

        return [
            'taxonomy' => $term->taxonomy,
            'field' => 'term_id',
            'terms' => [$term->term_id],
            'include_children' => $taxonomy instanceof \WP_Taxonomy && $taxonomy->hierarchical,
        ];
    }
}
