<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Listing\ListChoice;
use App\Listing\ListChoices;
use App\Listing\ListRow;
use App\Product\ProductTaxonomy;
use App\ThirdParty\Bundle\Bundle;
use Timber\Image;
use Timber\Timber;

final class CatalogueRows
{
    /**
     * @return list<ListRow>
     */
    public static function categories(CatalogueSelection $selection): array
    {
        $rows = [new ListRow(
            '',
            __('Alles', 'minomarkt'),
            $selection->inCategories([])->address()->forPage(1),
            $selection->archive === null && $selection->categories === [],
            count(CatalogueDishes::all()),
            self::everythingPhoto(),
        )];
        foreach (CatalogueCategory::all() as $category) {
            $rows[] = new ListRow(
                ListChoices::join($category->slugs),
                $category->name,
                $selection->inCategories($category->slugs)->address()->forPage(1),
                !$selection->isFixed() && ($category->hasSlugs(...$selection->categories) || self::isKindOfPizza($category, $selection)),
                $category->count,
                $category->photo(),
            );
        }

        return $rows;
    }

    public static function pizzas(CatalogueSelection $selection): ?ListChoices
    {
        $kinds = CatalogueCategory::pizzaKinds();
        $slugs = array_keys($kinds);
        $isEvery = self::isEveryPizza($selection);
        if ($selection->isFixed() || (!$isEvery && !(count($selection->categories) === 1 && in_array($selection->categories[0], $slugs, true)))) {
            return null;
        }

        $choices = [new ListChoice(ListChoices::join($slugs), __('Alle pizza\'s', 'minomarkt'), $selection->inCategories($slugs)->address()->forPage(1), $isEvery)];
        foreach ($kinds as $slug => $name) {
            $choices[] = new ListChoice($slug, $name, $selection->inCategories([$slug])->address()->forPage(1), !$isEvery && $selection->categories === [$slug]);
        }

        return new ListChoices(__('Soort pizza', 'minomarkt'), CatalogueParameter::Category->value, $choices);
    }

    public static function isEveryPizza(CatalogueSelection $selection): bool
    {
        $slugs = array_keys(CatalogueCategory::pizzaKinds());

        return count($slugs) > 1 && count($selection->categories) === count($slugs) && array_diff($slugs, $selection->categories) === [];
    }

    /**
     * @return list<ListChoice>
     */
    public static function removable(CatalogueSelection $selection): array
    {
        $isRow = !$selection->isFixed() && (count($selection->categories) === 1 || self::isEveryPizza($selection));
        $isArchive = $selection->archive?->taxonomy === ProductTaxonomy::Ingredient->value && $selection->categories === [] && $selection->ingredients === [$selection->archive->slug];
        $choices = [];
        foreach ($isRow ? [] : $selection->categories as $slug) {
            $choices[] = self::choice($slug, ProductTaxonomy::Category, $selection->withCategories(array_values(array_diff($selection->categories, [$slug]))));
        }
        foreach ($isArchive ? [] : $selection->ingredients as $slug) {
            $choices[] = self::choice($slug, ProductTaxonomy::Ingredient, $selection->withIngredients(array_values(array_diff($selection->ingredients, [$slug]))));
        }
        foreach ($selection->allergens as $slug) {
            $choices[] = self::choice($slug, ProductTaxonomy::Allergen, $selection->withAllergens(array_values(array_diff($selection->allergens, [$slug]))));
        }

        return $choices;
    }

    private static function choice(string $slug, ProductTaxonomy $taxonomy, CatalogueSelection $without): ListChoice
    {
        $term = get_term_by('slug', $slug, $taxonomy->value);

        return new ListChoice($slug, $term instanceof \WP_Term ? html_entity_decode($term->name, ENT_QUOTES | ENT_HTML5) : $slug, $without->address()->forPage(1), true);
    }

    private static function isKindOfPizza(CatalogueCategory $category, CatalogueSelection $selection): bool
    {
        return count($category->slugs) > 1 && count($selection->categories) === 1 && in_array($selection->categories[0], $category->slugs, true);
    }

    private static function everythingPhoto(): ?Image
    {
        $imageId = array_find(Bundle::published(), static fn (Bundle $bundle): bool => (int) $bundle->imageId > 0)?->imageId;

        return $imageId !== null ? Timber::get_image($imageId) : null;
    }
}
