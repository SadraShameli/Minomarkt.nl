<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

use App\Search\SearchablePostTypes;
use App\Search\SearchQuery;
use App\Search\SearchRequest;
use App\Search\SiteSearch;

final readonly class FacetSiteSearch
{
    public const string ENGINE = 'mino_site_search';

    private const string ENGINE_LABEL = 'Algolia (Relevanssi als terugval)';

    private const string SEARCH_FACET_TYPE = 'search';

    private const string SKIP_FACET = 'continue';

    private const string ORDER_BY_MATCHES = 'post__in';

    private const int NO_MATCH = 0;

    public function __construct(private SiteSearch $search)
    {
    }

    /**
     * @param array<string, string> $engines
     * @return array<string, string>
     */
    public function registerEngine(array $engines): array
    {
        $engines[self::ENGINE] = self::ENGINE_LABEL;

        return $engines;
    }

    /**
     * @param array{facet: array<string, mixed>, selected_values: mixed} $params
     */
    public function filterPosts(mixed $matches, array $params): mixed
    {
        $facet = $params['facet'];
        if (($facet['type'] ?? null) !== self::SEARCH_FACET_TYPE || ($facet['search_engine'] ?? null) !== self::ENGINE) {
            return $matches;
        }

        $selected = $params['selected_values'];
        $keyword = is_array($selected) ? ($selected[0] ?? '') : $selected;
        $keyword = is_string($keyword) ? trim($keyword) : '';

        return $keyword === '' ? self::SKIP_FACET : $this->search->matchingPostIds(new SearchQuery($keyword, SearchablePostTypes::all()));
    }

    /**
     * @param array<string, mixed> $queryArgs
     * @return array<string, mixed>
     */
    public function constrainTemplate(array $queryArgs, \FacetWP_Renderer $renderer): array
    {
        if (($renderer->template['name'] ?? null) !== SiteSearchFacet::TEMPLATE) {
            return $queryArgs;
        }

        $queryArgs['post_type'] = SearchablePostTypes::all();
        $keyword = SearchRequest::keyword();
        if ($keyword === '') {
            return $queryArgs;
        }

        $postIds = $this->search->matchingPostIds(new SearchQuery($keyword, SearchablePostTypes::all()));
        $queryArgs['post__in'] = $postIds === [] ? [self::NO_MATCH] : $postIds;
        $queryArgs['orderby'] = self::ORDER_BY_MATCHES;
        $renderer->is_search = true;

        return $queryArgs;
    }
}
