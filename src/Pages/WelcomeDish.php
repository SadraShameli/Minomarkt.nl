<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;
use App\Helpers\ProductCardContext;
use App\Helpers\ProductSelection;
use App\Homepage\Dish;
use App\Product\ProductLabel;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final readonly class WelcomeDish
{
    private const int LIMIT = 6;

    /**
     * @param list<ProductLabel> $labels
     */
    private function __construct(
        public Dish $dish,
        public string $category,
        public array $labels,
        public bool $hasAllergenConflict,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(PageBlock $block): array
    {
        $dishes = array_filter(array_map(self::fromCard(...), ProductSelection::build($block->values('selected_products'))));

        return array_slice(array_values($dishes), 0, self::LIMIT);
    }

    /**
     * @param ProductCard $card
     */
    private static function fromCard(array $card): ?self
    {
        $dish = Dish::fromCard($card);
        $category = $card['productCategories'][0] ?? null;

        return $dish !== null ? new self(
            $dish,
            $category !== null ? HtmlText::plain($category->name) : '',
            $card['productLabels'],
            $card['hasAllergenConflict'],
        ) : null;
    }
}
