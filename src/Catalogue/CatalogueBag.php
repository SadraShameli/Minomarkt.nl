<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Pages\SearchDrawing;
use App\Product\CategoryKind;
use App\Product\DishCategories;

final class CatalogueBag
{
    private const int MOST_DISHES = 3;

    /** @var non-empty-list<SearchDrawing> */
    private const array EVERYTHING = [SearchDrawing::Wrap, SearchDrawing::Pizza, SearchDrawing::Burger];

    /**
     * @param list<string> $categories
     */
    public static function drawing(array $categories): SearchDrawing
    {
        return self::ofKind($categories)[0] ?? SearchDrawing::Bag;
    }

    /**
     * @return non-empty-list<SearchDrawing>
     */
    public static function dishesOf(CatalogueSelection $selection): array
    {
        $dishes = self::ofKind(self::categoriesOf($selection));
        if ($dishes !== []) {
            return $dishes;
        }

        $drawings = array_map(
            static fn (string $slug): SearchDrawing => self::drawing([$slug]),
            array_slice(CatalogueGroup::chosen($selection)?->slugs() ?? [], 0, self::MOST_DISHES),
        );

        return $drawings === [] ? self::EVERYTHING : $drawings;
    }

    public static function drawingOf(CatalogueSelection $selection): SearchDrawing
    {
        return CatalogueGroup::chosen($selection) !== null ? self::dishesOf($selection)[0] : self::drawing(self::categoriesOf($selection));
    }

    /**
     * @param list<string> $categories
     * @return list<SearchDrawing>
     */
    private static function ofKind(array $categories): array
    {
        $kinds = array_map(DishCategories::kindOf(...), $categories);
        if ($kinds === []) {
            return [];
        }
        if (array_all($kinds, static fn (?CategoryKind $kind): bool => $kind === CategoryKind::Pizza)) {
            return CategoryKind::Pizza->drawings();
        }

        return count($kinds) === 1 ? $kinds[0]?->drawings() ?? [SearchDrawing::Platter] : [];
    }

    /**
     * @return list<string>
     */
    private static function categoriesOf(CatalogueSelection $selection): array
    {
        return $selection->isFixed() ? [] : $selection->categories;
    }
}
