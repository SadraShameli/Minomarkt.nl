<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Content\PostStatus;
use App\Helpers\HtmlText;
use App\Search\SearchablePostTypes;
use App\Search\SearchQuery;
use App\Search\SearchResultGroup;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Search\SiteSearchFactory;

final readonly class SearchFindings
{
    /**
     * @param array<string, list<\WP_Post>> $posts
     */
    private function __construct(private array $posts, private ?SearchResultGroup $first = null)
    {
    }

    public static function of(string $keyword): ?self
    {
        $query = new SearchQuery($keyword, SearchablePostTypes::all());
        if (!$query->hasWords()) {
            return new self([]);
        }

        $ids = SiteSearchFactory::create()->answer($query);
        if ($ids === null) {
            return null;
        }

        $posts = [];
        foreach (self::published($ids) as $post) {
            $posts[self::groupOf($post)->value][] = $post;
        }

        $namesPage = array_any(
            $posts[SearchResultGroup::Pages->value] ?? [],
            static fn (\WP_Post $page): bool => mb_strtolower(HtmlText::plain(get_the_title($page))) === mb_strtolower(trim($keyword)),
        );

        return new self($posts, $namesPage ? SearchResultGroup::Pages : null);
    }

    /**
     * @return list<SearchResultGroup>
     */
    public function groups(): array
    {
        $groups = array_values(array_filter(SearchResultGroup::cases(), fn (SearchResultGroup $group): bool => $this->in($group) !== []));

        return $this->first === null
            ? $groups
            : [$this->first, ...array_values(array_filter($groups, fn (SearchResultGroup $group): bool => $group !== $this->first))];
    }

    /**
     * @return list<\WP_Post>
     */
    public function in(SearchResultGroup $group): array
    {
        return $this->posts[$group->value] ?? [];
    }

    public function count(?SearchResultGroup $group = null): int
    {
        return $group !== null ? count($this->in($group)) : array_sum(array_map(count(...), $this->posts));
    }

    /**
     * @param list<int> $ids
     * @return list<\WP_Post>
     */
    private static function published(array $ids): array
    {
        if ($ids === []) {
            return [];
        }

        $query = new \WP_Query([
            'post_type' => SearchablePostTypes::all(),
            'post_status' => PostStatus::Publish->value,
            'post__in' => $ids,
            'orderby' => 'post__in',
            'posts_per_page' => -1,
            'ignore_sticky_posts' => true,
            'no_found_rows' => true,
        ]);

        return array_values(array_filter($query->posts ?? [], static fn (mixed $post): bool => $post instanceof \WP_Post));
    }

    private static function groupOf(\WP_Post $post): SearchResultGroup
    {
        $group = SearchResultGroup::forPost($post);
        if ($group !== SearchResultGroup::Bundles || Bundle::find($post->ID) !== null) {
            return $group;
        }

        error_log('[Mino Search] Bundle ' . $post->ID . ' could not be loaded; shown as a page result');

        return SearchResultGroup::Pages;
    }
}
