<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Listing\ListSlice;
use App\Product\ProductTaxonomy;
use App\Search\SearchablePostTypes;
use App\Search\SearchQuery;
use App\ThirdParty\Search\SiteSearchFactory;

final readonly class Catalogue
{
    private const int PER_PAGE = 12;

    /**
     * @param list<CatalogueDish> $searched
     * @param list<CatalogueDish> $found
     * @param ListSlice<CatalogueDish> $shown
     */
    private function __construct(
        public CatalogueSelection $selection,
        public bool $isAnswered,
        public array $searched,
        public array $found,
        public ListSlice $shown,
    ) {
    }

    public static function requested(): self
    {
        static $requested = null;

        return $requested ??= self::of(CatalogueSelection::requested(), CatalogueParameter::Page->requestedPage());
    }

    public function mixesCategories(): bool
    {
        if ($this->selection->search !== '') {
            return true;
        }

        $first = array_map(
            static fn (CatalogueDish $dish): string => array_first($dish->terms(ProductTaxonomy::Category))->slug ?? '',
            $this->found,
        );

        return count(array_unique($first)) > 1;
    }

    private static function of(CatalogueSelection $selection, int $page): self
    {
        $searched = $selection->search === '' ? CatalogueDishes::all() : self::matching($selection->search);
        $found = $selection->filter($searched ?? []);

        return new self($selection, $searched !== null, $searched ?? [], $found, ListSlice::of($found, $page, self::PER_PAGE));
    }

    /**
     * @return list<CatalogueDish>|null
     */
    private static function matching(string $keyword): ?array
    {
        $ids = SiteSearchFactory::create()->answer(new SearchQuery($keyword, SearchablePostTypes::all()));
        if ($ids === null) {
            return null;
        }

        $dishes = [];
        foreach (CatalogueDishes::all() as $dish) {
            $dishes[$dish->post->ID] = $dish;
        }

        return array_values(array_filter(array_map(static fn (int $id): ?CatalogueDish => $dishes[$id] ?? null, $ids)));
    }
}
