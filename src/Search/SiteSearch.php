<?php

declare(strict_types=1);

namespace App\Search;

final readonly class SiteSearch
{
    /**
     * @param list<SearchEngine> $engines
     */
    public function __construct(private array $engines)
    {
    }

    /**
     * @return list<int>
     */
    public function matchingPostIds(SearchQuery $query): array
    {
        return $this->answer($query) ?? [];
    }

    /**
     * @return list<int>|null
     */
    public function answer(SearchQuery $query): ?array
    {
        foreach ($this->engines as $engine) {
            if (!$engine->isAvailable()) {
                continue;
            }

            try {
                return $engine->matchingPostIds($query);
            } catch (SearchEngineUnavailable $exception) {
                error_log('[Mino Search] ' . $exception->getMessage() . '; trying the next engine');
            }
        }

        error_log(sprintf('[Mino Search] No search engine answered "%s"; showing no results', $query->keyword));

        return null;
    }
}
