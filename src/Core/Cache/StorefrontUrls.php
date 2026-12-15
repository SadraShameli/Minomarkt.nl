<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\Config\OptionsRepository;
use App\Product\ProductTaxonomy;
use App\ServiceArea\ShopFacts;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Seo\UtilityPage;

final class StorefrontUrls
{
    private const int FEATURED_PRODUCTS = 5;
    private const int FEATURED_BUNDLES = 2;

    /** @return list<string> */
    public static function publicPages(): array
    {
        $private = [OptionsRepository::instance()->welcomeOffer()->landingPageId()];
        foreach (UtilityPage::cases() as $page) {
            $private[] = $page->id();
        }
        $pages = self::published(['page'], array_values(array_filter($private)));
        $bundles = self::published([Bundle::POST_TYPE]);
        $products = self::products();
        $priority = array_intersect([home_url('/'), ShopFacts::menuUrl(), ShopFacts::shopUrl()], $pages);
        $urls = [
            ...$priority,
            BundleHub::url(),
            ...array_intersect(self::products(self::FEATURED_PRODUCTS), $products),
            ...array_slice($bundles, 0, self::FEATURED_BUNDLES),
            ...self::archiveUrls(ProductTaxonomy::Category),
            ...$bundles,
            ...$products,
            ...$pages,
            (string) get_post_type_archive_link(PostTypeServiceArea::$postTypeName),
            ...self::published([PostTypeServiceArea::$postTypeName, PostTypeKnowledgeBase::$postTypeName, 'post']),
        ];
        foreach (ProductTaxonomy::cases() as $taxonomy) {
            if ($taxonomy !== ProductTaxonomy::Category) {
                array_push($urls, ...self::archiveUrls($taxonomy));
            }
        }

        $origin = wp_parse_url(home_url('/'));
        $result = [];
        foreach (array_unique($urls) as $url) {
            $parts = wp_parse_url($url);
            if (!is_array($parts) || !is_array($origin) || empty($parts['host'])
                || $parts['host'] !== ($origin['host'] ?? null) || ($parts['scheme'] ?? null) !== ($origin['scheme'] ?? null)
                || ($parts['port'] ?? null) !== ($origin['port'] ?? null)
                || array_intersect(['user', 'pass', 'query', 'fragment'], array_keys($parts)) !== []) {
                continue;
            }
            $result[] = $url;
        }

        return $result;
    }

    /** @return list<string> */
    private static function products(int $limit = -1): array
    {
        $query = [
            'status' => 'publish',
            'visibility' => 'catalog',
            'orderby' => 'ID',
            'order' => 'ASC',
            'limit' => $limit,
            'return' => 'ids',
        ];
        if ($limit > 0) {
            $query['stock_status'] = 'instock';
            $query['orderby'] = 'popularity';
            $query['order'] = 'DESC';
        }
        $products = wc_get_products($query);

        return is_array($products) ? self::permalinks(array_values(array_filter($products, 'is_int'))) : [];
    }

    /**
     * @param list<string> $types
     * @param list<int> $excluded
     * @return list<string>
     */
    private static function published(array $types, array $excluded = []): array
    {
        $ids = get_posts([
            'post_type' => $types,
            'post_status' => 'publish',
            'has_password' => false,
            'posts_per_page' => -1,
            'orderby' => 'ID',
            'order' => 'ASC',
            'fields' => 'ids',
            'post__not_in' => $excluded,
        ]);

        return self::permalinks(array_values($ids), $excluded);
    }

    /**
     * @param list<int> $ids
     * @param list<int> $excluded
     * @return list<string>
     */
    private static function permalinks(array $ids, array $excluded = []): array
    {
        $urls = [];
        foreach ($ids as $id) {
            if (get_post_status($id) !== 'publish' || get_post_field('post_password', $id) !== '') {
                continue;
            }
            if ($excluded !== [] && array_intersect($excluded, get_post_ancestors($id)) !== []) {
                continue;
            }
            $urls[] = (string) get_permalink($id);
        }

        return $urls;
    }

    /** @return list<string> */
    private static function archiveUrls(ProductTaxonomy $taxonomy): array
    {
        $terms = get_terms([
            'taxonomy' => $taxonomy->value,
            'hide_empty' => true,
            'orderby' => 'term_id',
            'order' => 'ASC',
        ]);
        if (is_wp_error($terms)) {
            error_log(sprintf('[Mino catalog preload] %s: %s', $taxonomy->value, $terms->get_error_code()));

            return [];
        }

        $urls = [];
        foreach ($terms as $term) {
            $url = get_term_link($term);
            if (is_string($url)) {
                $urls[] = $url;
            }
        }

        return $urls;
    }
}
