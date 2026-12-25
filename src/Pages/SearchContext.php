<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Cache\EdgeCacheTag;
use App\Homepage\Favourites;
use App\Listing\ListAddress;
use App\Listing\ListChoice;
use App\Listing\ListChoices;
use App\Listing\Listing;
use App\Search\SearchPrices;
use App\Search\SearchRequest;
use App\Search\SearchResultGroup;

final class SearchContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(string $keyword): array
    {
        EdgeCacheTag::ProductCatalogue->tag();
        EdgeCacheTag::Bundles->tag();
        $findings = $keyword !== '' ? SearchFindings::of($keyword) : null;
        $isUnanswered = $keyword !== '' && $findings === null;
        if ($isUnanswered) {
            nocache_headers();
            do_action('litespeed_control_set_nocache', 'mino search unavailable');
        }

        $requested = SearchResultGroup::forPostType(SearchParameter::Group->requested());
        $chosen = $requested !== null && $findings?->in($requested) ? $requested : null;
        $address = new ListAddress(home_url('/'), SearchParameter::Page->value, [SearchRequest::KEYWORD_PARAM => $keyword]);
        $isFound = $findings !== null && $findings->count() > 0;

        return [
            'keyword' => $keyword,
            'trail' => [new PageLink(__('Home', 'minomarkt'), home_url('/')), new PageLink(__('Zoeken', 'minomarkt'), '')],
            'status' => self::status($keyword, $findings, $chosen),
            'longestWord' => self::longestWord($keyword),
            'quickChoices' => $keyword === '' ? self::quickChoices($address) : [],
            'drawing' => self::drawing($findings),
            'drawings' => SearchDrawing::perProduct(),
            'prices' => SearchPrices::current(),
            'hints' => $keyword === '' ? SearchHint::all() : [],
            'filters' => $isFound ? self::filters($findings, $chosen, $address) : null,
            'sections' => $isFound ? SearchSection::listOf($findings, $chosen, $address) : [],
            'notice' => match (true) {
                $isUnanswered => new SearchNotice(
                    __('Zoeken lukt nu even niet', 'minomarkt'),
                    __('Probeer het zo nog eens, of kies hieronder een gerecht of categorie.', 'minomarkt'),
                ),
                $keyword !== '' && !$isFound => new SearchNotice(__('Probeer een ander zoekwoord', 'minomarkt')),
                default => null,
            },
            'favourites' => $isFound ? [] : Favourites::tiles(),
            'categories' => $isFound ? [] : SearchCategory::all(),
        ];
    }

    private static function status(string $keyword, ?SearchFindings $findings, ?SearchResultGroup $chosen): string
    {
        if ($keyword === '') {
            return __('Waar ben je naar op zoek?', 'minomarkt');
        }
        if ($findings === null) {
            return sprintf(__('Geen antwoord voor “%s”', 'minomarkt'), $keyword);
        }

        $count = $findings->count($chosen);

        return $count === 0
            ? sprintf(__('Geen resultaten voor “%s”', 'minomarkt'), $keyword)
            : sprintf(_n('%1$d resultaat voor “%2$s”', '%1$d resultaten voor “%2$s”', $count, 'minomarkt'), $count, $keyword);
    }

    private static function longestWord(string $keyword): int
    {
        return max(array_map(mb_strlen(...), explode(' ', sprintf('“%s”', $keyword))));
    }

    private static function drawing(?SearchFindings $findings): SearchDrawing
    {
        return match (true) {
            $findings === null => SearchDrawing::Pizza,
            $findings->count() === 0 => SearchDrawing::EmptyPlate,
            default => SearchDrawing::mostFound($findings->in(SearchResultGroup::Products)),
        };
    }

    /**
     * @return list<PageLink>
     */
    private static function quickChoices(ListAddress $address): array
    {
        return array_map(
            static fn (string $word): PageLink => new PageLink($word, $address->with(SearchRequest::KEYWORD_PARAM, $word)->forPage(1)),
            [__('kapsalon', 'minomarkt'), __('pizza', 'minomarkt'), __('burger', 'minomarkt'), __('catering', 'minomarkt')],
        );
    }

    private static function filters(SearchFindings $findings, ?SearchResultGroup $chosen, ListAddress $address): ?Listing
    {
        $groups = $findings->groups();
        if (count($groups) < 2) {
            return null;
        }

        $choices = [new ListChoice('', __('Alles', 'minomarkt'), $address->forPage(1), $chosen === null, count: $findings->count())];
        foreach ($groups as $group) {
            $choices[] = new ListChoice(
                $group->postType(),
                $group->title(),
                $address->with(SearchParameter::Group->value, $group->postType())->forPage(1),
                $group === $chosen,
                count: $findings->count($group),
            );
        }

        return new Listing(
            url: $address->url,
            count: '',
            isFiltered: $chosen !== null,
            search: null,
            choices: new ListChoices(__('Soort', 'minomarkt'), SearchParameter::Group->value, $choices),
            pager: null,
        );
    }
}
