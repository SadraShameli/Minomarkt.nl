<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Helpers\HtmlText;
use App\Product\ProductLabel;
use App\Product\ProductTaxonomy;

final readonly class CatalogueFilter
{
    private const int MOST_SHOWN = 16;

    /**
     * @param list<CatalogueFilterOption> $options
     */
    private function __construct(
        public string $label,
        public string $parameter,
        public array $options,
        public bool $isFolding,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(Catalogue $catalogue): array
    {
        $selection = $catalogue->selection;

        return array_values(array_filter([
            self::labels($selection->filter($catalogue->searched), $selection),
            self::categories($selection->withCategories([])->filter($catalogue->searched), $selection->categories),
            self::ingredients($selection->withIngredients([])->filter($catalogue->searched), $selection->ingredients),
        ], static fn (self $filter): bool => $filter->options !== []));
    }

    /**
     * @param list<CatalogueDish> $found
     */
    private static function labels(array $found, CatalogueSelection $selection): self
    {
        $options = [];
        foreach (ProductLabel::cases() as $label) {
            $isChosen = in_array($label, $selection->labels, true);
            $isFixed = $selection->archive?->taxonomy === $label->taxonomy()->value && $selection->archive->slug === $label->termSlug();
            if ($isChosen || (!$isFixed && array_any($found, static fn (CatalogueDish $dish): bool => $dish->hasLabel($label)))) {
                $options[] = new CatalogueFilterOption($label->termSlug(), $label->label(), $isChosen);
            }
        }

        return new self(__('Voorkeur', 'minomarkt'), CatalogueParameter::Label->value, $options, isFolding: false);
    }

    /**
     * @param list<CatalogueDish> $dishes
     * @param list<string> $chosen
     */
    private static function categories(array $dishes, array $chosen): self
    {
        $counts = self::counts($dishes, ProductTaxonomy::Category);
        $terms = get_terms(['taxonomy' => ProductTaxonomy::Category->value, 'hide_empty' => false, 'orderby' => 'menu_order']);
        $options = [];
        foreach (is_array($terms) ? $terms : [] as $term) {
            $isChosen = in_array($term->slug, $chosen, true);
            if ($isChosen || isset($counts[$term->slug])) {
                $options[] = new CatalogueFilterOption($term->slug, HtmlText::plain($term->name), $isChosen);
            }
        }

        return new self(__('Categorie', 'minomarkt'), CatalogueParameter::Category->value, $options, isFolding: false);
    }

    /**
     * @param list<CatalogueDish> $dishes
     * @param list<string> $chosen
     */
    private static function ingredients(array $dishes, array $chosen): self
    {
        $counts = self::counts($dishes, ProductTaxonomy::Ingredient);
        arsort($counts);
        $first = array_map(strval(...), array_keys(array_slice($counts, 0, self::MOST_SHOWN, true)));
        $slugs = array_values(array_unique([...array_map(strval(...), array_keys($counts)), ...$chosen]));
        $options = [];
        foreach ($slugs as $slug) {
            $term = get_term_by('slug', $slug, ProductTaxonomy::Ingredient->value);
            if ($term instanceof \WP_Term) {
                $isChosen = in_array($slug, $chosen, true);
                $options[] = new CatalogueFilterOption($slug, HtmlText::plain($term->name), $isChosen, isFolded: !$isChosen && !in_array($slug, $first, true));
            }
        }
        usort($options, static fn (CatalogueFilterOption $one, CatalogueFilterOption $two): int => strcasecmp(remove_accents($one->name), remove_accents($two->name)));

        return new self(
            __('Ingrediënten', 'minomarkt'),
            CatalogueParameter::Ingredient->value,
            $options,
            isFolding: array_any($options, static fn (CatalogueFilterOption $option): bool => $option->isFolded),
        );
    }

    /**
     * @param list<CatalogueDish> $dishes
     * @return array<array-key, int>
     */
    private static function counts(array $dishes, ProductTaxonomy $taxonomy): array
    {
        return array_count_values(array_merge(...array_map(
            static fn (CatalogueDish $dish): array => array_column($dish->terms($taxonomy), 'slug'),
            $dishes,
        )));
    }
}
