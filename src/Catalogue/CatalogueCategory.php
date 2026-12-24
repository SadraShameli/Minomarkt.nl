<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Helpers\HtmlText;
use App\Product\CategoryKind;
use App\Product\DishCategories;
use App\Product\ProductTaxonomy;
use Timber\Image;
use Timber\Timber;

final readonly class CatalogueCategory
{
    /**
     * @param list<string> $slugs
     */
    private function __construct(
        public string $name,
        public array $slugs,
        public int $count,
        private int $photoId,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function all(): array
    {
        $pizzas = array_keys(self::pizzaKinds());
        $categories = $pizzas === [] ? [] : [self::of(self::pizzaName(), $pizzas)];
        foreach (self::terms() as $term) {
            if (!self::isPizza($term)) {
                $categories[] = self::of(HtmlText::plain($term->name), [$term->slug]);
            }
        }

        return array_values(array_filter($categories, static fn (self $category): bool => $category->count > 0));
    }

    /**
     * @return array<string, string>
     */
    public static function pizzaKinds(): array
    {
        $names = [];
        foreach (self::terms() as $term) {
            if (self::isPizza($term)) {
                $names[$term->slug] = HtmlText::plain($term->name);
            }
        }

        return $names;
    }

    public static function pizzaName(): string
    {
        return __('Pizza\'s', 'minomarkt');
    }

    public function photo(): ?Image
    {
        return $this->photoId > 0 ? Timber::get_image($this->photoId) : null;
    }

    public function hasSlugs(string ...$slugs): bool
    {
        return count($slugs) === count($this->slugs) && array_diff($slugs, $this->slugs) === [];
    }

    /**
     * @param list<string> $slugs
     */
    private static function of(string $name, array $slugs): self
    {
        $dishes = array_filter(
            CatalogueDishes::all(),
            static fn (CatalogueDish $dish): bool => $dish->hasAny(ProductTaxonomy::Category, $slugs),
        );
        $pictured = array_find($dishes, static fn (CatalogueDish $dish): bool => has_post_thumbnail($dish->post));

        return new self($name, $slugs, count($dishes), $pictured !== null ? (int) get_post_thumbnail_id($pictured->post) : 0);
    }

    private static function isPizza(\WP_Term $term): bool
    {
        return DishCategories::kindOf($term->slug) === CategoryKind::Pizza;
    }

    /**
     * @return list<\WP_Term>
     */
    private static function terms(): array
    {
        $terms = get_terms(['taxonomy' => ProductTaxonomy::Category->value, 'hide_empty' => true, 'orderby' => 'menu_order']);

        return is_array($terms) ? array_values(array_filter($terms, static fn (mixed $term): bool => $term instanceof \WP_Term)) : [];
    }
}
