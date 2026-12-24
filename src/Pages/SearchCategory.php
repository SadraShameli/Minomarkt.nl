<?php

declare(strict_types=1);

namespace App\Pages;

use App\Catalogue\CatalogueCategory;
use App\Catalogue\CatalogueSelection;
use App\Product\CategoryKind;
use App\Product\DishCategories;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use Timber\Image;
use Timber\Timber;

final readonly class SearchCategory
{
    private function __construct(
        public string $title,
        public string $url,
        public string $count,
        public ?Image $photo,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function all(): array
    {
        $everything = CatalogueSelection::everything();
        $categories = array_map(static fn (CatalogueCategory $category): self => new self(
            $category->name,
            $everything->inCategories($category->slugs)->address()->forPage(1),
            self::isDrinks($category)
                ? sprintf(_n('%d drank', '%d dranken', $category->count, 'minomarkt'), $category->count)
                : sprintf(_n('%d gerecht', '%d gerechten', $category->count, 'minomarkt'), $category->count),
            $category->photo(),
        ), CatalogueCategory::all());

        return array_values(array_filter([...$categories, self::packages()]));
    }

    private static function isDrinks(CatalogueCategory $category): bool
    {
        return array_all($category->slugs, static fn (string $slug): bool => DishCategories::kindOf($slug) === CategoryKind::Drinks);
    }

    private static function packages(): ?self
    {
        $packages = Bundle::published();
        $imageId = array_find($packages, static fn (Bundle $bundle): bool => (int) $bundle->imageId > 0)?->imageId;

        return $packages === [] ? null : new self(
            __('Pakketten', 'minomarkt'),
            BundleHub::url(),
            sprintf(_n('%d pakket', '%d pakketten', count($packages), 'minomarkt'), count($packages)),
            $imageId !== null ? Timber::get_image($imageId) : null,
        );
    }
}
