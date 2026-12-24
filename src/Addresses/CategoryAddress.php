<?php

declare(strict_types=1);

namespace App\Addresses;

use App\Catalogue\CatalogueParameter;
use App\Listing\ListChoices;
use App\Product\ProductTaxonomy;

final class CategoryAddress
{
    private const string LINK = '~^%s/(?:[^/]+/)*([^/]+)$~';

    public static function find(string $slug): ?\WP_Term
    {
        $term = get_term_by('slug', $slug, ProductTaxonomy::Category->value);
        if ($term instanceof \WP_Term) {
            return $term;
        }

        $id = FormerAddresses::Categories->idOf($slug);
        $renamed = $id > 0 ? get_term($id, ProductTaxonomy::Category->value) : null;

        return $renamed instanceof \WP_Term ? $renamed : null;
    }

    /**
     * @param list<string> $slugs
     * @return list<string>
     */
    public static function current(array $slugs): array
    {
        return array_values(array_unique(array_map(static fn (string $slug): string => self::find($slug)->slug ?? $slug, $slugs)));
    }

    public static function slugIn(string $path): string
    {
        $taxonomy = get_taxonomy(ProductTaxonomy::Category->value);
        $base = $taxonomy instanceof \WP_Taxonomy && is_array($taxonomy->rewrite) ? trim((string) ($taxonomy->rewrite['slug'] ?? ''), '/') : '';

        return $base !== '' && preg_match(sprintf(self::LINK, preg_quote($base, '~')), $path, $match) === 1 ? $match[1] : '';
    }

    /**
     * @return list<string>
     */
    public static function linkedBy(string $url): array
    {
        $slug = self::slugIn(SitePage::pathOf($url));
        if ($slug !== '') {
            return self::current([$slug]);
        }

        $parameters = [];
        wp_parse_str((string) wp_parse_url($url, PHP_URL_QUERY), $parameters);
        $chosen = $parameters[CatalogueParameter::Category->value] ?? '';

        return is_string($chosen) ? self::current(ListChoices::split($chosen)) : [];
    }
}
