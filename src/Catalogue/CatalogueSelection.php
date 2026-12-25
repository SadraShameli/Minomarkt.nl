<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Addresses\CategoryAddress;
use App\Helpers\ProductArchiveContext;
use App\Listing\ListAddress;
use App\Listing\ListChoices;
use App\Product\ProductLabel;
use App\Product\ProductTaxonomy;
use App\Shop\ShopFacts;
use App\ThirdParty\Woo\HiddenDefaultProductCategory;

final readonly class CatalogueSelection
{
    /**
     * @param list<string> $categories
     * @param list<string> $ingredients
     * @param list<string> $allergens
     * @param list<ProductLabel> $labels
     */
    private function __construct(
        public ?\WP_Term $archive,
        public array $categories = [],
        public array $ingredients = [],
        public array $allergens = [],
        public string $search = '',
        public array $labels = [],
    ) {
    }

    public static function everything(): self
    {
        return new self(null);
    }

    public static function requested(): self
    {
        $archive = ProductArchiveContext::term();

        return new self(
            $archive,
            self::chosen(CatalogueParameter::Category, ProductTaxonomy::Category, $archive),
            self::chosen(CatalogueParameter::Ingredient, ProductTaxonomy::Ingredient, $archive),
            array_values(array_diff(
                self::chosen(CatalogueParameter::Allergen, ProductTaxonomy::Allergen, null),
                $archive?->taxonomy === ProductTaxonomy::Allergen->value ? [$archive->slug] : [],
            )),
            CatalogueParameter::Search->requested(),
            array_values(array_filter(
                ProductLabel::ofSlugs(CatalogueParameter::Label->chosen()),
                static fn (ProductLabel $label): bool => $archive?->taxonomy !== $label->taxonomy()->value || $archive->slug !== $label->termSlug(),
            )),
        );
    }

    public function isFixed(): bool
    {
        return $this->fixedTaxonomy() !== null;
    }

    public function isFiltered(): bool
    {
        return $this->search !== '' || $this->ingredients !== [] || $this->allergens !== [] || $this->labels !== [] || $this->categories !== [];
    }

    /**
     * @param list<string> $categories
     */
    public function inCategories(array $categories): self
    {
        return new self(null, $categories, search: $this->search);
    }

    /**
     * @param list<string> $categories
     */
    public function withCategories(array $categories): self
    {
        return new self($this->archive, $categories, $this->ingredients, $this->allergens, $this->search, $this->labels);
    }

    /**
     * @param list<string> $ingredients
     */
    public function withIngredients(array $ingredients): self
    {
        return new self($this->archive, $this->categories, $ingredients, $this->allergens, $this->search, $this->labels);
    }

    /**
     * @param list<string> $allergens
     */
    public function withAllergens(array $allergens): self
    {
        return new self($this->archive, $this->categories, $this->ingredients, $allergens, $this->search, $this->labels);
    }

    /**
     * @param list<ProductLabel> $labels
     */
    public function withLabels(array $labels): self
    {
        return new self($this->archive, $this->categories, $this->ingredients, $this->allergens, $this->search, $labels);
    }

    public function withoutSearch(): self
    {
        return new self($this->archive, $this->categories, $this->ingredients, $this->allergens, labels: $this->labels);
    }

    /**
     * @param list<CatalogueDish> $dishes
     * @return list<CatalogueDish>
     */
    public function filter(array $dishes): array
    {
        $fixed = $this->fixedTaxonomy();

        return array_values(array_filter($dishes, fn (CatalogueDish $dish): bool => $dish->hasAny(ProductTaxonomy::Category, $this->categories)
            && $dish->hasAny(ProductTaxonomy::Ingredient, $this->ingredients)
            && $dish->hasAny(ProductTaxonomy::Allergen, $this->allergens)
            && array_all($this->labels, static fn (ProductLabel $label): bool => $dish->hasLabel($label))
            && ($fixed === null || $this->archive === null || $dish->hasAny($fixed, [$this->archive->slug]))));
    }

    public function address(): ListAddress
    {
        $page = $this->page();
        $link = $page !== null ? get_term_link($page) : ShopFacts::shopUrl();

        return new ListAddress(is_string($link) ? $link : ShopFacts::shopUrl(), CatalogueParameter::Page->value, [
            CatalogueParameter::Search->value => $this->search,
            CatalogueParameter::Category->value => $page?->taxonomy === ProductTaxonomy::Category->value ? '' : ListChoices::join($this->categories),
            CatalogueParameter::Ingredient->value => $page?->taxonomy === ProductTaxonomy::Ingredient->value ? '' : ListChoices::join($this->ingredients),
            CatalogueParameter::Allergen->value => ListChoices::join($this->allergens),
            CatalogueParameter::Label->value => ListChoices::join(array_map(static fn (ProductLabel $label): string => $label->termSlug(), $this->labels)),
        ]);
    }

    private function page(): ?\WP_Term
    {
        if ($this->isFixed()) {
            return $this->archive;
        }
        if (count($this->categories) === 1) {
            $category = get_term_by('slug', $this->categories[0], ProductTaxonomy::Category->value);

            return $category instanceof \WP_Term ? $category : null;
        }

        return $this->categories === [] && $this->archive?->taxonomy === ProductTaxonomy::Ingredient->value && $this->ingredients === [$this->archive->slug]
            ? $this->archive
            : null;
    }

    private function fixedTaxonomy(): ?ProductTaxonomy
    {
        $taxonomy = ProductTaxonomy::tryFrom($this->archive->taxonomy ?? '');

        return match ($taxonomy) {
            ProductTaxonomy::Tag, ProductTaxonomy::Allergen, ProductTaxonomy::Diet => $taxonomy,
            ProductTaxonomy::Category, ProductTaxonomy::Ingredient, null => null,
        };
    }

    /**
     * @return list<string>
     */
    private static function chosen(CatalogueParameter $parameter, ProductTaxonomy $taxonomy, ?\WP_Term $archive): array
    {
        $hidden = HiddenDefaultProductCategory::defaultTerm()?->slug;
        $chosen = array_values(array_filter(
            $taxonomy === ProductTaxonomy::Category ? CategoryAddress::current($parameter->chosen()) : $parameter->chosen(),
            static fn (string $slug): bool => ($taxonomy !== ProductTaxonomy::Category || $slug !== $hidden) && get_term_by('slug', $slug, $taxonomy->value) instanceof \WP_Term,
        ));

        return $chosen === [] && $archive?->taxonomy === $taxonomy->value ? [$archive->slug] : $chosen;
    }
}
