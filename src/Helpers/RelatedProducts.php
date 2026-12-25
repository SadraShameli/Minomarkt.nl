<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Catalogue\CatalogueDish;
use App\Catalogue\CatalogueDishes;
use App\Product\CategoryKind;
use App\Product\DishCategories;
use App\Product\ProductTaxonomy;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 */
final class RelatedProducts
{
    /**
     * @return list<ProductCard>
     */
    public static function cards(int $productId): array
    {
        $dishes = CatalogueDishes::all();
        $position = array_find_key($dishes, static fn (CatalogueDish $dish): bool => $dish->post->ID === $productId);
        $kind = $position === null ? null : self::kindOf($dishes[$position]);
        if ($position === null || $kind === null) {
            return [];
        }

        $next = [...array_slice($dishes, $position + 1), ...array_slice($dishes, 0, $position)];

        return ProductSelection::build([
            ...self::idsOf($kind, $next),
            ...self::inTurn(array_map(static fn (CategoryKind $companion): array => self::idsOf($companion, $dishes), $kind->companions())),
        ]);
    }

    /**
     * @param list<CatalogueDish> $dishes
     * @return list<int>
     */
    private static function idsOf(CategoryKind $kind, array $dishes): array
    {
        return array_values(array_map(
            static fn (CatalogueDish $dish): int => $dish->post->ID,
            array_filter($dishes, static fn (CatalogueDish $dish): bool => self::kindOf($dish) === $kind),
        ));
    }

    /**
     * @param list<list<int>> $rows
     * @return list<int>
     */
    private static function inTurn(array $rows): array
    {
        $ids = [];
        foreach (range(0, max([0, ...array_map(count(...), $rows)])) as $turn) {
            foreach ($rows as $row) {
                if (isset($row[$turn])) {
                    $ids[] = $row[$turn];
                }
            }
        }

        return $ids;
    }

    private static function kindOf(CatalogueDish $dish): ?CategoryKind
    {
        $category = array_first($dish->terms(ProductTaxonomy::Category));

        return $category === null ? null : DishCategories::kindOf($category->slug);
    }
}
