<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Config\OptionsRepository;
use App\Search\SearchEngine;
use App\Search\SearchEngineUnavailable;
use App\Search\SearchQuery;

final readonly class AlgoliaSearchEngine implements SearchEngine
{
    private const string NAME = 'Algolia';

    private const string HITS = 'hits';

    private const int MAX_HITS = 1000;

    private const int CACHE_TTL_SECONDS = 10 * MINUTE_IN_SECONDS;

    public function __construct(
        private OptionsRepository $options = new OptionsRepository(),
        private AlgoliaIndex $index = AlgoliaIndex::Content,
    ) {
    }

    public function isAvailable(): bool
    {
        return $this->options->algolia()->canSearch();
    }

    public function matchingPostIds(SearchQuery $query): array
    {
        $indexName = $this->index->name();
        $store = Cache::for(CacheGroup::SiteSearch, self::CACHE_TTL_SECONDS);
        $cacheKey = md5($indexName . '|' . $query->keyword . '|' . implode(',', $query->postTypes));
        $cached = $store->get($cacheKey);
        if (is_array($cached)) {
            return array_values(array_filter($cached, 'is_int'));
        }

        try {
            $response = AlgoliaClient::forSearch($this->options->algolia())->search($indexName, [
                'query' => $query->keyword,
                'hitsPerPage' => self::MAX_HITS,
                'filters' => AlgoliaAttribute::PostType->anyOf($query->postTypes),
                'attributesToRetrieve' => [AlgoliaAttribute::ObjectId->value],
                'attributesToHighlight' => [],
                'responseFields' => [self::HITS],
            ]);
        } catch (AlgoliaRequestFailed $exception) {
            throw new SearchEngineUnavailable(self::NAME, $exception->getMessage(), $exception);
        }

        $postIds = $this->postIds($response);
        $store->set($cacheKey, $postIds);

        return $postIds;
    }

    /**
     * @param array<string, mixed> $response
     * @return list<int>
     */
    private function postIds(array $response): array
    {
        $hits = $response[self::HITS] ?? null;
        if (!is_array($hits)) {
            throw new SearchEngineUnavailable(self::NAME, 'the response has no hits');
        }

        $postIds = [];
        foreach ($hits as $hit) {
            $objectId = is_array($hit) ? ($hit[AlgoliaAttribute::ObjectId->value] ?? null) : null;
            if (is_string($objectId) && ctype_digit($objectId)) {
                $postIds[] = (int) $objectId;
            }
        }

        return $postIds;
    }
}
