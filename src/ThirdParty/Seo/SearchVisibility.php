<?php

declare(strict_types=1);

namespace App\ThirdParty\Seo;

use App\Core\Bootable;
use App\ThirdParty\ACF\Taxonomies\TaxonomyKnowledgeBaseTopic;
use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\Taxonomies\TaxonomyFAQCategories;

final class SearchVisibility implements Bootable
{
    private const string PAGE_POST_TYPE = 'page';

    private bool $faqArchiveNotFound = false;

    public function boot(): void
    {
        add_filter('wp_robots', [$this, 'robots'], PHP_INT_MAX);
        add_filter('option_wds_sitemap_options', [$this, 'sitemapOptions']);
        add_filter('default_option_wds_sitemap_options', [$this, 'sitemapOptions']);
        add_filter('wp_sitemaps_taxonomies', [$this, 'sitemapTaxonomies'], PHP_INT_MAX);
        add_filter('wds_sitemap_ignored_page_ids', [$this, 'excludedPageIds']);
        add_filter('wp_sitemaps_posts_query_args', [$this, 'sitemapPostsQuery'], PHP_INT_MAX, 2);
        add_filter('redirect_canonical', [$this, 'redirectCanonical']);
        add_action('template_redirect', [$this, 'handleFaqArchive'], 1);
    }

    /**
     * @param array<string, bool|string> $robots
     * @return array<string, bool|string>
     */
    public function robots(array $robots): array
    {
        if (is_search() || $this->faqArchiveNotFound || is_tax(self::internalTaxonomies())) {
            unset($robots['index']);
            $robots['noindex'] = true;
        }

        return $robots;
    }

    /**
     * @param array<string, bool|int|string|array<array-key, bool|int|string>>|false $options
     * @return array<string, bool|int|string|array<array-key, bool|int|string>>
     */
    public function sitemapOptions(array|false $options): array
    {
        $options = $options !== false ? $options : [];
        foreach (self::unlistedTaxonomies() as $taxonomy) {
            $options['taxonomies-' . $taxonomy . '-not_in_sitemap'] = true;
        }

        return $options;
    }

    /**
     * @param array<string, \WP_Taxonomy> $taxonomies
     * @return array<string, \WP_Taxonomy>
     */
    public function sitemapTaxonomies(array $taxonomies): array
    {
        foreach (self::unlistedTaxonomies() as $taxonomy) {
            unset($taxonomies[$taxonomy]);
        }

        return $taxonomies;
    }

    /**
     * @param list<int> $ids
     * @return list<int>
     */
    public function excludedPageIds(array $ids): array
    {
        foreach (UtilityPage::cases() as $page) {
            $id = $page->id();
            if ($id !== null) {
                $ids[] = $id;
            }
        }

        return array_values(array_unique($ids));
    }

    /**
     * @param array<string, bool|int|string|array<int, int|string>> $args
     * @return array<string, bool|int|string|array<int, int|string>>
     */
    public function sitemapPostsQuery(array $args, string $postType): array
    {
        if ($postType !== self::PAGE_POST_TYPE) {
            return $args;
        }

        $excluded = $args['post__not_in'] ?? [];
        $ids = is_array($excluded) ? array_map('intval', $excluded) : [];
        $args['post__not_in'] = $this->excludedPageIds(array_values($ids));

        return $args;
    }

    public function handleFaqArchive(): void
    {
        if (!is_tax(TaxonomyFAQCategories::$taxonomyName)) {
            return;
        }

        global $wp_query;

        $this->faqArchiveNotFound = true;
        $wp_query->set_404();
        status_header(404);
        nocache_headers();
    }

    public function redirectCanonical(string|false $redirect): string|false
    {
        return $this->faqArchiveNotFound ? false : $redirect;
    }

    /**
     * @return list<string>
     */
    private static function unlistedTaxonomies(): array
    {
        return [...self::internalTaxonomies(), ...array_column(BlogTaxonomy::cases(), 'value')];
    }

    /**
     * @return list<string>
     */
    private static function internalTaxonomies(): array
    {
        $taxonomies = [TaxonomyFAQCategories::$taxonomyName, TaxonomyKnowledgeBaseTopic::$taxonomyName];
        foreach (ProductTaxonomy::cases() as $taxonomy) {
            if (!$taxonomy->indexable()) {
                $taxonomies[] = $taxonomy->value;
            }
        }

        return $taxonomies;
    }
}
