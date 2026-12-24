<?php

declare(strict_types=1);

namespace App\ThirdParty\Search;

use App\Core\Bootable;
use App\Search\SearchablePostTypes;
use App\Search\SearchableTaxonomies;
use App\Search\SearchQuery;

final class RelevanssiSearch implements Bootable
{
    private const string FUZZY_ALWAYS = 'always';

    private const string ENABLED = 'on';

    private const string DISABLED = 'off';

    public function boot(): void
    {
        add_filter('pre_option_relevanssi_index_post_types', [SearchablePostTypes::class, 'all']);
        add_filter('pre_option_relevanssi_index_taxonomies_list', [SearchableTaxonomies::class, 'all']);
        add_filter('pre_option_relevanssi_index_excerpt', static fn (): string => self::ENABLED);
        add_filter('pre_option_relevanssi_excerpts', static fn (): string => self::DISABLED);
        add_filter('pre_option_relevanssi_fuzzy', static fn (): string => self::FUZZY_ALWAYS);
        add_filter('relevanssi_search_ok', [$this, 'allowsSearch'], 20, 2);
    }

    public function allowsSearch(bool $isAllowed, \WP_Query $query): bool
    {
        $keyword = $query->get('s');

        return $isAllowed && is_string($keyword) && !(new SearchQuery($keyword, []))->isTooLongForFuzzyMatching();
    }
}
