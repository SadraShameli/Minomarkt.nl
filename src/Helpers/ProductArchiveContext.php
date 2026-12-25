<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Product\ProductTaxonomy;

final class ProductArchiveContext
{
    private const string FIRST_SENTENCE = '/^.+?[.!?](?=\s|$)/us';

    private const string FIRST_SENTENCE_IN_HTML = '/^.+?[.!?](?=\s|<|$)/us';

    private const string TAG = '/<[^>]+>/';

    private const string EMPTY_AT_START = '~^((?:\s*<\w+[^>]*>)*?)\s*<(\w+)[^>]*>(?:\s|<br\s*/?>)*</\2>\s*~';

    private const string BREAK_AT_START = '~^((?:\s*<(?!br\b)\w+[^>]*>)*)(?:\s|<br\s*/?>)+~';

    public static function title(): ?string
    {
        return self::term()?->name;
    }

    public static function description(): ?string
    {
        $source = self::source();

        return $source === null ? null : trim(wpautop($source));
    }

    public static function afterIntro(): string
    {
        $description = self::description() ?? '';
        if (preg_match(self::FIRST_SENTENCE_IN_HTML, $description, $match) !== 1 || HtmlText::plain($match[0]) !== self::intro()) {
            return $description;
        }

        preg_match_all(self::TAG, $match[0], $opened);
        $rest = implode('', $opened[0]) . substr($description, strlen($match[0]));
        do {
            $rest = preg_replace([self::EMPTY_AT_START, self::BREAK_AT_START], '$1', $rest, count: $removed) ?? $rest;
        } while ($removed > 0 && $rest !== '');

        return trim($rest);
    }

    public static function intro(): ?string
    {
        $description = self::description();
        if ($description === null) {
            return null;
        }

        $plain = HtmlText::plain($description);
        $sentence = preg_match(self::FIRST_SENTENCE, $plain, $match) === 1 ? $match[0] : $plain;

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

        $uri = $_SERVER['REQUEST_URI'] ?? '';

        return is_string($uri) ? self::fromPath($uri) : null;
    }

    private static function source(): ?string
    {
        $term = self::term();
        if ($term === null) {
            return null;
        }

        $description = trim(wp_kses_post($term->description));

        return $description !== '' ? $description : ProductTaxonomy::tryFrom($term->taxonomy)?->description($term->name);
    }

    private static function fromPath(string $uri): ?\WP_Term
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
}
