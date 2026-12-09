<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

use App\Core\Bootable;
use App\Search\SiteSearch;
use App\ThirdParty\Algolia\AlgoliaSearchEngine;
use App\ThirdParty\Search\RelevanssiSearchEngine;

final class Facet implements Bootable
{
    private FacetConfigLoader $config;

    private FacetArchivePreselector $preselector;

    private FacetCategoryPrioritizer $prioritizer;

    private FacetHtmlRenderer $renderer;

    private FacetSiteSearch $siteSearch;

    private BundleFacetIndexer $bundleIndexer;

    public function boot(): void
    {
        $this->config = new FacetConfigLoader(get_stylesheet_directory() . '/facetwp/facetwp.json');
        $this->preselector = new FacetArchivePreselector();
        $this->prioritizer = new FacetCategoryPrioritizer();
        $this->renderer = new FacetHtmlRenderer();
        $this->siteSearch = new FacetSiteSearch(new SiteSearch([new AlgoliaSearchEngine(), new RelevanssiSearchEngine()]));
        $this->bundleIndexer = new BundleFacetIndexer();

        add_filter('facetwp_facets', [$this->config, 'appendFacets']);
        add_filter('facetwp_templates', [$this->config, 'appendTemplates']);
        add_filter('facetwp_is_main_query', static fn (): bool => false);
        add_filter('facetwp_load_a11y', static fn (): bool => true);
        add_filter('facetwp_shortcode_html', [$this->renderer, 'renderInitialFacet'], 10, 2);
        add_filter('facetwp_facet_html', [$this->renderer, 'decorateFacetHtml'], 10, 2);
        add_filter('facetwp_facet_pager_link', [$this->renderer, 'pagerLink'], 10, 2);
        add_filter('facetwp_result_count', [$this->renderer, 'resultCount'], 10, 2);
        add_filter('facetwp_filtered_post_ids', [$this->prioritizer, 'prioritize'], 10, 2);
        add_filter('facetwp_filtered_query_args', [$this->prioritizer, 'enforceOrdering'], 10, 2);
        add_filter('facetwp_preload_url_vars', [$this->preselector, 'preselect']);
        add_filter('facetwp_query_args', [$this->preselector, 'constrainArchive'], 10, 2);
        add_filter('facetwp_query_args', [$this->siteSearch, 'constrainTemplate'], 10, 2);
        add_filter('facetwp_facet_search_engines', [$this->siteSearch, 'registerEngine']);
        add_filter('facetwp_facet_filter_posts', [$this->siteSearch, 'filterPosts'], 10, 2);
        add_filter('facetwp_indexer_post_facet', [$this->bundleIndexer, 'indexCategories'], 10, 2);
    }
}
