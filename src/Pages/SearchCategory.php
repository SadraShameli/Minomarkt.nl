<?php

declare(strict_types=1);

namespace App\Pages;

use App\Catalogue\CatalogueCategory;
use App\Catalogue\CatalogueSelection;
use App\Product\DishCategories;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use Timber\Image;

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
            DishCategories::countLabel($category->count, $category->slugs),
            $category->photo(),
        ), CatalogueCategory::all());

        return array_values(array_filter([...$categories, self::packages()]));
    }

    private static function packages(): ?self
    {
        $packages = Bundle::published();
        $photo = array_find($packages, static fn (Bundle $bundle): bool => (int) $bundle->squareImageId() > 0)?->squareImage();

        return $packages === [] ? null : new self(
            __('Pakketten', 'minomarkt'),
            BundleHub::url(),
            sprintf(_n('%d pakket', '%d pakketten', count($packages), 'minomarkt'), count($packages)),
            $photo,
        );
    }
}
