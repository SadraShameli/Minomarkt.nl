<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\BundleCard;
use App\Listing\ListAddress;
use App\Listing\ListChoices;
use App\Listing\Listing;
use App\Listing\ListSearch;
use App\Listing\ListSlice;
use App\Listing\Pager;
use App\Listing\SearchWords;
use App\Product\ProductTaxonomy;
use App\Search\SearchQuery;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Search\SiteSearchFactory;

final readonly class BundleList
{
    private const int PER_PAGE = 6;

    /**
     * @param list<BundleCard> $cards
     */
    private function __construct(
        public Listing $listing,
        public array $cards,
    ) {
    }

    public static function requested(): self
    {
        $keyword = BundleListParameter::Search->requested();
        $bundles = Bundle::published();
        $categories = [];
        $labels = [];
        foreach ($bundles as $bundle) {
            $categories[$bundle->id] = self::categoriesOf($bundle);
            $labels += $categories[$bundle->id];
        }
        asort($labels, SORT_NATURAL | SORT_FLAG_CASE);
        $active = array_values(array_intersect(BundleListParameter::Category->requestedValues(), array_map(strval(...), array_keys($labels))));

        $found = self::matching($bundles, $keyword);
        $chosen = $active === [] ? $found : array_values(array_filter(
            $found,
            static fn (Bundle $bundle): bool => array_any($active, static fn (string $category): bool => isset($categories[$bundle->id][$category])),
        ));
        $available = [];
        foreach ($found as $bundle) {
            $available += $categories[$bundle->id];
        }

        $slice = ListSlice::of($chosen, BundleListParameter::Page->requestedPage(), self::PER_PAGE);
        $address = new ListAddress(BundleHub::url(), BundleListParameter::Page->value, [
            BundleListParameter::Search->value => $keyword,
            BundleListParameter::Category->value => ListChoices::join($active),
        ]);

        return new self(
            new Listing(
                url: $address->url,
                count: sprintf(_n('%d pakket', '%d pakketten', count($chosen), 'minomarkt'), count($chosen)),
                isFiltered: $keyword !== '' || $active !== [],
                search: new ListSearch(BundleListParameter::Search->value, $keyword, __('Zoek een pakket', 'minomarkt')),
                choices: ListChoices::severalWithAll(
                    __('Bevat', 'minomarkt'),
                    BundleListParameter::Category->value,
                    $address,
                    $labels,
                    $active,
                    array_map(strval(...), array_keys($available)),
                ),
                pager: Pager::of($slice->page, $slice->pages, $address),
            ),
            BundleCard::inList($slice->items),
        );
    }

    /**
     * @param list<Bundle> $bundles
     * @return list<Bundle>
     */
    private static function matching(array $bundles, string $keyword): array
    {
        if ($keyword === '') {
            return $bundles;
        }

        $words = SearchWords::of($keyword);
        $byId = array_column($bundles, null, 'id');
        $found = [];
        foreach (SiteSearchFactory::create()->matchingPostIds(new SearchQuery($keyword, [Bundle::POST_TYPE])) as $id) {
            if (isset($byId[$id])) {
                $found[$id] = $byId[$id];
            }
        }
        foreach ($words->words === [] ? [] : $byId as $id => $bundle) {
            if ($words->isIn(self::dishNames($bundle))) {
                $found[$id] ??= $bundle;
            }
        }

        return array_values($found);
    }

    private static function dishNames(Bundle $bundle): string
    {
        $names = [];
        foreach ($bundle->items as $item) {
            $names[] = get_the_title($item->productId);
        }

        return html_entity_decode(implode(' ', $names), ENT_QUOTES | ENT_HTML5);
    }

    /**
     * @return array<array-key, string>
     */
    private static function categoriesOf(Bundle $bundle): array
    {
        $categories = [];
        foreach ($bundle->items as $item) {
            $terms = get_the_terms($item->productId, ProductTaxonomy::Category->value);
            foreach (is_array($terms) ? $terms : [] as $term) {
                $categories[$term->slug] = html_entity_decode($term->name, ENT_QUOTES | ENT_HTML5);
            }
        }

        return $categories;
    }
}
