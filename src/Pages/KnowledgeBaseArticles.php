<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ArticleContext;
use App\Listing\ListAddress;
use App\Listing\ListChoice;
use App\Listing\ListChoices;
use App\Listing\Listing;
use App\Listing\ListSearch;
use App\Listing\Pager;
use App\Search\SearchablePostTypes;
use App\Search\SearchQuery;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\ACF\Taxonomies\TaxonomyKnowledgeBaseTopic;
use App\ThirdParty\Search\SiteSearchFactory;

/**
 * @phpstan-import-type ArticleCard from ArticleContext
 */
final readonly class KnowledgeBaseArticles
{
    private const int PER_PAGE = 5;

    private const int COLUMNS = 3;

    /**
     * @param list<ArticleCard> $cards
     */
    private function __construct(
        public Listing $listing,
        public array $cards,
        public bool $featuresFirst,
    ) {
    }

    public static function requested(): self
    {
        $keyword = KnowledgeBaseParameter::Search->requested();
        $topics = self::topics();
        $topic = array_find($topics, static fn (\WP_Term $term): bool => $term->slug === KnowledgeBaseParameter::Topic->requested());
        $found = self::matching($keyword);
        $chosen = $topic !== null ? self::within($found, $topic) : $found;
        $pages = max(1, (int) ceil(count($chosen) / self::PER_PAGE));
        $page = min($pages, max(1, (int) KnowledgeBaseParameter::Page->requested()));
        $address = new ListAddress((string) get_permalink(), KnowledgeBaseParameter::Page->value, [
            KnowledgeBaseParameter::Search->value => $keyword,
            KnowledgeBaseParameter::Topic->value => $topic->slug ?? '',
        ]);
        $shown = array_slice($chosen, ($page - 1) * self::PER_PAGE, self::PER_PAGE);

        return new self(
            new Listing(
                url: $address->url,
                count: sprintf(_n('%d artikel', '%d artikelen', count($chosen), 'minomarkt'), count($chosen)),
                isFiltered: $keyword !== '' || $topic !== null,
                search: new ListSearch(KnowledgeBaseParameter::Search->value, $keyword, __('Zoek een artikel, bijv. kapsalon of halal', 'minomarkt')),
                choices: self::choices($topics, $topic, $found, $address),
                pager: Pager::of($page, $pages, $address),
            ),
            array_map(ArticleContext::card(...), $shown),
            count($shown) % self::COLUMNS !== 0,
        );
    }

    /**
     * @return list<\WP_Term>
     */
    private static function topics(): array
    {
        $topics = get_terms([
            'taxonomy' => TaxonomyKnowledgeBaseTopic::$taxonomyName,
            'hide_empty' => true,
            'orderby' => 'count',
            'order' => 'DESC',
        ]);

        return is_array($topics) ? array_values(array_filter($topics, static fn (mixed $topic): bool => $topic instanceof \WP_Term)) : [];
    }

    /**
     * @return list<\WP_Post>
     */
    private static function matching(string $keyword): array
    {
        $query = [
            'post_type' => PostTypeKnowledgeBase::$postTypeName,
            'post_status' => 'publish',
            'posts_per_page' => -1,
            'orderby' => ['date' => 'DESC', 'ID' => 'ASC'],
            'no_found_rows' => true,
        ];
        if ($keyword !== '') {
            $ids = SiteSearchFactory::create()->matchingPostIds(new SearchQuery($keyword, SearchablePostTypes::all()));
            if ($ids === []) {
                return [];
            }
            $query['post__in'] = $ids;
            $query['orderby'] = 'post__in';
        }

        return array_values(array_filter((new \WP_Query($query))->posts ?? [], static fn (mixed $post): bool => $post instanceof \WP_Post));
    }

    /**
     * @param list<\WP_Post> $articles
     * @return list<\WP_Post>
     */
    private static function within(array $articles, \WP_Term $topic): array
    {
        return array_values(array_filter($articles, static fn (\WP_Post $article): bool => has_term($topic->term_id, $topic->taxonomy, $article)));
    }

    /**
     * @param list<\WP_Term> $topics
     * @param list<\WP_Post> $found
     */
    private static function choices(array $topics, ?\WP_Term $active, array $found, ListAddress $address): ListChoices
    {
        $parameter = KnowledgeBaseParameter::Topic->value;
        $choice = static fn (string $slug, string $name, bool $isActive, bool $isAvailable): ListChoice => new ListChoice($slug, $name, $address->with($parameter, $slug)->forPage(1), $isActive, $isAvailable);

        return new ListChoices(__('Onderwerp', 'minomarkt'), $parameter, [
            $choice('', __('Alles', 'minomarkt'), $active === null, true),
            ...array_map(static fn (\WP_Term $topic): ListChoice => $choice(
                $topic->slug,
                html_entity_decode($topic->name, ENT_QUOTES | ENT_HTML5),
                $topic->term_id === $active?->term_id,
                $topic->term_id === $active?->term_id || self::within($found, $topic) !== [],
            ), $topics),
        ]);
    }
}
