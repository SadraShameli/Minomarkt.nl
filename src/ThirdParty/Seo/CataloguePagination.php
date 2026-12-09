<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;
use App\Helpers\ProductArchiveContext;
use App\Product\ProductTaxonomy;
use App\Search\SearchRequest;
use App\ThirdParty\Facet\FacetUrlVar;

final class CataloguePagination implements Bootable
{
    private const string PAGE_QUERY = '_paged';

    public function boot(): void
    {
        add_filter('query_vars', [$this, 'queryVars']);
        add_filter('wds_process_canonical', [$this, 'processCanonical']);
        add_filter('smartcrawl_get_meta_title', [$this, 'title'], 20);
        add_filter('smartcrawl_get_opengraph_title', [$this, 'title'], 20);
        add_filter('smartcrawl_get_twitter_title', [$this, 'title'], 20);
        add_filter('document_title_parts', [$this, 'documentTitle'], 20);
        add_action('wp', [$this, 'removeDefaultCanonical']);
        add_action('wp_head', [$this, 'renderCanonical'], 1);
    }

    /**
     * @param list<string> $queryVars
     * @return list<string>
     */
    public function queryVars(array $queryVars): array
    {
        $queryVars[] = self::PAGE_QUERY;

        return array_values(array_unique($queryVars));
    }

    public static function page(): int
    {
        $page = get_query_var(self::PAGE_QUERY, 1);
        if (!is_int($page) && (!is_string($page) || !ctype_digit($page))) {
            return 1;
        }

        return max(1, (int) $page);
    }

    public static function applies(): bool
    {
        if (is_admin() || is_search() || is_404()) {
            return false;
        }

        if (function_exists('is_shop') && is_shop()) {
            return true;
        }

        $term = ProductArchiveContext::term();

        return $term !== null && ProductTaxonomy::tryFrom($term->taxonomy) !== null;
    }

    public static function url(int $page): string
    {
        $url = self::base();
        if ($url === '') {
            return '';
        }

        $url = add_query_arg(self::queryArgs(), $url);

        return $page > 1 ? add_query_arg(self::PAGE_QUERY, $page, $url) : $url;
    }

    public static function canonical(): string
    {
        if (!self::applies()) {
            return '';
        }

        $url = self::base();

        return $url !== '' && self::page() > 1 ? add_query_arg(self::PAGE_QUERY, self::page(), $url) : $url;
    }

    public function processCanonical(bool $enabled): bool
    {
        return self::ownsCanonical() ? false : $enabled;
    }

    public function removeDefaultCanonical(): void
    {
        if (self::ownsCanonical()) {
            remove_action('wp_head', 'rel_canonical');
        }
    }

    public function renderCanonical(): void
    {
        if (!self::ownsCanonical()) {
            return;
        }

        $canonical = self::canonical();
        if ($canonical !== '') {
            echo '<link rel="canonical" href="' . esc_url($canonical) . '" />' . "\n";
        }
    }

    public function title(string $title): string
    {
        if (!self::ownsCanonical()) {
            return $title;
        }

        $suffix = self::pageLabel();

        return str_ends_with($title, ' | ' . $suffix) ? $title : $title . ' | ' . $suffix;
    }

    /**
     * @param array<string, string> $parts
     * @return array<string, string>
     */
    public function documentTitle(array $parts): array
    {
        if (self::ownsCanonical()) {
            $parts['page'] = self::pageLabel();
        }

        return $parts;
    }

    private static function ownsCanonical(): bool
    {
        return self::applies() && self::page() > 1;
    }

    private static function pageLabel(): string
    {
        return sprintf(__('Pagina %d', 'minomarkt'), self::page());
    }

    private static function base(): string
    {
        if (SearchRequest::isActive()) {
            return SearchRequest::url();
        }

        $term = ProductArchiveContext::term();
        if ($term !== null) {
            $url = get_term_link($term);
            if (is_wp_error($url)) {
                error_log('[Mino SEO] Cannot resolve catalogue term URL: ' . $url->get_error_code());

                return '';
            }

            return $url;
        }

        $shopUrl = function_exists('wc_get_page_permalink') ? wc_get_page_permalink('shop') : '';
        if (function_exists('is_shop') && is_shop()) {
            return $shopUrl;
        }

        if (function_exists('FWP')) {
            $uri = FWP()->facet->http_params['uri'] ?? null;
            if (is_string($uri) && $uri !== '') {
                $path = wp_parse_url($uri, PHP_URL_PATH);
                if (is_string($path)) {
                    return home_url('/' . ltrim($path, '/'));
                }
            }
        }

        return $shopUrl;
    }

    /**
     * @return array<string, string>
     */
    private static function queryArgs(): array
    {
        $args = [];
        if (function_exists('FWP')) {
            foreach (FWP()->facet->facets ?? [] as $name => $facet) {
                if (!is_string($name) || !is_array($facet)) {
                    continue;
                }

                $selected = $facet['selected_values'] ?? [];
                $values = [];
                foreach (is_array($selected) ? $selected : [$selected] as $value) {
                    if (is_string($value) || is_int($value)) {
                        $values[] = sanitize_text_field((string) $value);
                    }
                }

                $key = FacetUrlVar::for(sanitize_key($name));
                unset($args[$key]);
                if ($values !== []) {
                    $args[$key] = implode(',', $values);
                }
            }
        }

        return $args;
    }
}
