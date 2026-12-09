<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

final class FacetCategoryPrioritizer
{
    /** @var array<int> */
    private array $lastSortedPostIds = [];

    /**
     * @param array<int> $postIds
     * @return array<int>
     */
    public function prioritize(array $postIds, \FacetWP_Renderer $renderer): array
    {
        $priorityCategories = $this->getPriorityCategories();

        if ($priorityCategories === [] || $postIds === [] || $renderer->is_search) {
            $this->lastSortedPostIds = $postIds;

            return $postIds;
        }

        $priorityIndex = [];
        foreach ($priorityCategories as $idx => $termId) {
            $priorityIndex[$termId] = $idx;
        }

        $ranked = [];
        foreach ($postIds as $position => $postId) {
            $terms = wp_get_object_terms($postId, 'product_cat', ['fields' => 'ids']);

            $rank = null;
            if (!is_wp_error($terms)) {
                foreach ($terms as $termId) {
                    if (isset($priorityIndex[$termId])) {
                        $rank = $priorityIndex[$termId];
                        break;
                    }
                }
            }

            $ranked[] = [
                'id' => $postId,
                'rank' => $rank,
                'position' => $position,
            ];
        }

        usort($ranked, static function (array $a, array $b): int {
            if ($a['rank'] === $b['rank']) {
                return $a['position'] <=> $b['position'];
            }
            if ($a['rank'] === null) {
                return 1;
            }
            if ($b['rank'] === null) {
                return -1;
            }

            return $a['rank'] <=> $b['rank'];
        });

        $sorted = array_map(static fn (array $item): int => (int) $item['id'], $ranked);
        $this->lastSortedPostIds = $sorted;

        return $sorted;
    }

    /**
     * @param array<string, mixed> $queryArgs
     * @return array<string, mixed>
     */
    public function enforceOrdering(array $queryArgs, \FacetWP_Renderer $renderer): array
    {
        if ($this->lastSortedPostIds === []) {
            return $queryArgs;
        }

        $queryArgs['post__in'] = $this->lastSortedPostIds;
        $queryArgs['orderby'] = 'post__in';
        $queryArgs['order'] = 'ASC';

        return $queryArgs;
    }

    /**
     * @return list<int>
     */
    private function getPriorityCategories(): array
    {
        return ProductOverviewSettingsResolver::current()->priorityCategoryIds;
    }
}
