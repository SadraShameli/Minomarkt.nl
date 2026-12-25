<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Helpers\HtmlText;
use App\Listing\ListAddress;
use App\Listing\Listing;
use App\Listing\ListRow;
use App\Listing\ListSearch;
use App\Product\ProductTaxonomy;

final readonly class CatalogueBar
{
    private const int LONG_CATEGORY = 16;

    private const string SPACE_BEFORE_LAST_WORD = '/ (?=\S* )/';

    /**
     * @param list<ListRow> $rows
     */
    private function __construct(
        public string $category,
        public bool $isLongCategory,
        public string $drawing,
        public array $rows,
        public Listing $list,
        public ListAddress $address,
    ) {
    }

    public static function of(CatalogueSelection $selection): self
    {
        $address = $selection->withCategories([])->address();
        $category = self::category($selection);

        return new self(
            category: preg_replace(self::SPACE_BEFORE_LAST_WORD, "\u{00A0}", $category) ?? $category,
            isLongCategory: mb_strlen($category) >= self::LONG_CATEGORY,
            drawing: CatalogueBag::drawingOf($selection)->value,
            rows: CatalogueRows::categories($selection->withoutSearch()),
            list: new Listing(
                url: $address->url,
                count: '',
                isFiltered: false,
                search: new ListSearch(CatalogueParameter::Search->value, $selection->search, __('Zoek naar een product', 'minomarkt')),
                choices: null,
                pager: null,
            ),
            address: $address,
        );
    }

    private static function category(CatalogueSelection $selection): string
    {
        $group = CatalogueGroup::chosen($selection);
        if ($group !== null) {
            return $group->title;
        }

        $count = $selection->isFixed() ? 0 : count($selection->categories);
        if ($count > 1) {
            return sprintf(__('%d categorieën', 'minomarkt'), $count);
        }

        $term = $count === 1
            ? get_term_by('slug', $selection->categories[0], ProductTaxonomy::Category->value)
            : null;

        return $term instanceof \WP_Term ? HtmlText::plain($term->name) : __('Categorieën', 'minomarkt');
    }
}
