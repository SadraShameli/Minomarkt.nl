<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ArticleContext;
use App\Helpers\BundleCard;
use App\Helpers\DishTile;
use App\Helpers\PanelTone;
use App\Helpers\ProductCardContext;
use App\Listing\FilledRows;
use App\Listing\ListAddress;
use App\Listing\ListSlice;
use App\Listing\Pager;
use App\Search\SearchResultGroup;
use App\ThirdParty\Bundle\Bundle;

/**
 * @phpstan-import-type ArticleCard from ArticleContext
 */
final readonly class SearchSection
{
    private const int DISHES_PER_PAGE = 15;

    private const int TEXTS_PER_PAGE = 6;

    /**
     * @param list<DishTile>|list<BundleCard>|list<ArticleCard>|list<SearchPageCard> $cards
     */
    private function __construct(
        public SearchResultGroup $group,
        public PanelTone $tone,
        public array $cards,
        public ?Pager $pager,
        public ?FilledRows $rows,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(SearchFindings $findings, ?SearchResultGroup $chosen, ListAddress $address): array
    {
        $sections = [];
        $above = PanelTone::Dark;
        foreach ($chosen !== null ? [$chosen] : $findings->groups() as $group) {
            $above = self::tone($group, $above);
            $found = $findings->in($group);
            $slice = ListSlice::of(
                $found,
                $chosen !== null ? SearchParameter::Page->requestedPage() : 1,
                self::perPage($group),
            );
            $rows = $group === SearchResultGroup::Products ? FilledRows::of($found, $slice, self::DISHES_PER_PAGE) : null;
            $sections[] = new self(
                $group,
                $above,
                self::cards($group, [...$rows->early ?? [], ...$slice->items]),
                Pager::of($slice->page, $slice->pages, $address->with(SearchParameter::Group->value, $group->postType())),
                $rows,
            );
        }

        return $sections;
    }

    private static function perPage(SearchResultGroup $group): int
    {
        return match ($group) {
            SearchResultGroup::Products => self::DISHES_PER_PAGE,
            SearchResultGroup::Bundles => PHP_INT_MAX,
            SearchResultGroup::Articles, SearchResultGroup::Pages => self::TEXTS_PER_PAGE,
        };
    }

    private static function tone(SearchResultGroup $group, PanelTone $above): PanelTone
    {
        return $group === SearchResultGroup::Products || $above === PanelTone::Light ? PanelTone::White : PanelTone::Light;
    }

    /**
     * @param list<\WP_Post> $posts
     * @return list<DishTile>|list<BundleCard>|list<ArticleCard>|list<SearchPageCard>
     */
    private static function cards(SearchResultGroup $group, array $posts): array
    {
        return match ($group) {
            SearchResultGroup::Products => DishTile::listOf(array_map(static fn (\WP_Post $post): array => ProductCardContext::build($post), $posts)),
            SearchResultGroup::Bundles => BundleCard::inRow(array_values(array_filter(array_map(static fn (\WP_Post $post): ?Bundle => Bundle::find($post->ID), $posts)))),
            SearchResultGroup::Articles => array_map(ArticleContext::card(...), $posts),
            SearchResultGroup::Pages => array_map(SearchPageCard::of(...), $posts),
        };
    }
}
