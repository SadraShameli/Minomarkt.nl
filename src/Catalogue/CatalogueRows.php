<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Listing\ListChoice;
use App\Listing\ListChoices;
use App\Listing\ListRow;
use App\Product\ProductLabel;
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
            CatalogueBag::drawing([])->value,
        )];
        foreach (CatalogueCategory::all() as $category) {
            $rows[] = new ListRow(
                ListChoices::join($category->slugs),
                $category->name,
                $selection->inCategories($category->slugs)->address()->forPage(1),
                !$selection->isFixed() && ($category->hasSlugs(...$selection->categories) || self::isKindOfPizza($category, $selection)),
                $category->count,
                $category->photo(),
                CatalogueBag::drawing($category->slugs)->value,
            );
        }

        return $rows;
    }

    public static function kinds(CatalogueSelection $selection): ?ListChoices
    {
        $group = CatalogueGroup::around($selection);
        if ($group === null) {
            return null;
        }

        $isWhole = $group->isWhole($selection);
        $choices = [new ListChoice(ListChoices::join($group->slugs()), $group->everything, $selection->inCategories($group->slugs())->address()->forPage(1), $isWhole)];
        foreach ($group->names as $slug => $name) {
            $choices[] = new ListChoice($slug, $group->shortName($name), $selection->inCategories([$slug])->address()->forPage(1), !$isWhole && $selection->categories === [$slug]);
        }

        return new ListChoices($group->title, CatalogueParameter::Category->value, $choices);
    }

    /**
     * @return list<ListChoice>
     */
    public static function removable(CatalogueSelection $selection): array
    {
        $isRow = !$selection->isFixed() && (count($selection->categories) === 1 || CatalogueGroup::chosen($selection) !== null);
        $isArchive = $selection->archive?->taxonomy === ProductTaxonomy::Ingredient->value && $selection->categories === [] && $selection->ingredients === [$selection->archive->slug];
        $choices = [];
        foreach ($selection->labels as $label) {
            $without = $selection->withLabels(array_values(array_filter($selection->labels, static fn (ProductLabel $other): bool => $other !== $label)));
            $choices[] = new ListChoice($label->termSlug(), $label->label(), $without->address()->forPage(1), true);
        }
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
        return count($category->slugs) > 1 && $selection->categories !== [] && array_diff($selection->categories, $category->slugs) === [];
    }

    private static function everythingPhoto(): ?Image
    {
        $imageId = array_find(Bundle::published(), static fn (Bundle $bundle): bool => (int) $bundle->imageId > 0)?->imageId;

        return $imageId !== null ? Timber::get_image($imageId) : null;
    }
}
