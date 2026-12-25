<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Catalogue\CatalogueCategory;
use App\Helpers\HtmlText;
use App\Product\CategoryField;
use App\Product\CategoryKind;
use App\Product\CategoryPlace;
use App\Product\DishCategories;

final readonly class DishCategory
{
    private const string FAVOURITES = 'favourites';

    /**
     * @param list<string> $slugs
     */
    private function __construct(
        public string $value,
        public string $label,
        public array $slugs,
        private int $position,
    ) {
    }

    public static function favourites(): self
    {
        return new self(self::FAVOURITES, __('Favorieten', 'minomarkt'), [], 0);
    }

    /**
     * @return list<self>
     */
    public static function all(): array
    {
        $categories = [];
        foreach (DishCategories::top() as $term) {
            if (!CategoryPlace::Home->shows($term)) {
                continue;
            }

            $isPizza = DishCategories::kindOf($term->slug) === CategoryKind::Pizza;
            $key = $isPizza ? CategoryKind::Pizza->value : 'category-' . $term->term_id;
            $position = (int) CategoryField::HomePosition->text($term) ?: PHP_INT_MAX;
            $group = $categories[$key] ?? null;
            $categories[$key] = new self(
                $key,
                $isPizza ? CatalogueCategory::pizzaName() : (CategoryField::HomeName->text($term) ?: HtmlText::plain($term->name)),
                [...$group->slugs ?? [], $term->slug],
                min($position, $group->position ?? PHP_INT_MAX),
            );
        }

        $categories = array_values($categories);
        usort($categories, static fn (self $first, self $second): int => $first->position <=> $second->position);

        return $categories;
    }
}
