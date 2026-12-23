<?php

declare(strict_types=1);

namespace App\ThirdParty\Search;

use App\Search\SearchEngine;
use App\Search\SearchQuery;

final class RelevanssiSearchEngine implements SearchEngine
{
    private const string QUERY_FUNCTION = 'relevanssi_do_query';

    private const string IDS_ONLY = 'ids';

    private const string PUBLISHED = 'publish';

    private const int ALL_RESULTS = -1;

    public function isAvailable(): bool
    {
        return function_exists(self::QUERY_FUNCTION);
    }

    public function matchingPostIds(SearchQuery $query): array
    {
        if ($query->isTooLongForFuzzyMatching()) {
            return [];
        }

        $search = new \WP_Query();
        $search->set('s', $query->keyword);
        $search->set('post_type', $query->postTypes);
        $search->set('post_status', self::PUBLISHED);
        $search->set('posts_per_page', self::ALL_RESULTS);
        $search->set('fields', self::IDS_ONLY);
        relevanssi_do_query($search);

        return array_values(array_map(
            static fn (mixed $post): int => $post instanceof \WP_Post ? $post->ID : (int) $post,
            $search->posts ?? [],
        ));
    }
}
