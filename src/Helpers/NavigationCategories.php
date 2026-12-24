<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Addresses\CategoryAddress;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Content\PostStatus;
use App\Product\CategoryPlace;
use App\Product\DishCategories;
use App\Product\ProductTaxonomy;
use Timber\Image;
use Timber\Timber;

final class NavigationCategories
{
    /**
     * @param list<string> $urls
     * @return list<NavigationCard>
     */
    public static function missingFrom(array $urls): array
    {
        $photos = Cache::for(CacheGroup::MenuSections, DAY_IN_SECONDS)
            ->remember('unlinked_' . hash('xxh128', implode('|', $urls)), static fn (): array => self::unlinked($urls));

        $missing = [];
        foreach ($photos as $categoryId => $photoId) {
            $category = get_term($categoryId, ProductTaxonomy::Category->value);
            if ($category instanceof \WP_Term) {
                $missing[] = NavigationCard::fromCategory($category, self::photo($photoId));
            }
        }

        return $missing;
    }

    /**
     * @param list<string> $urls
     * @return array<int, int>
     */
    private static function unlinked(array $urls): array
    {
        $linked = [];
        foreach (array_merge(...array_map(CategoryAddress::linkedBy(...), $urls)) as $slug) {
            $term = CategoryAddress::find($slug);
            if ($term !== null) {
                $linked[] = DishCategories::rootId($term);
            }
        }

        $photos = [];
        foreach (DishCategories::top() as $category) {
            $photoId = !in_array($category->term_id, $linked, true) && CategoryPlace::Header->shows($category) ? self::photoId($category) : null;
            if ($photoId !== null) {
                $photos[$category->term_id] = $photoId;
            }
        }

        return $photos;
    }

    private static function photoId(\WP_Term $category): ?int
    {
        $dishes = wc_get_products([
            'category' => [$category->slug],
            'limit' => -1,
            'order' => 'ASC',
            'orderby' => 'menu_order',
            'return' => 'ids',
            'status' => PostStatus::Publish->value,
            'visibility' => 'catalog',
        ]);
        if (!is_array($dishes) || $dishes === []) {
            return null;
        }

        $pictured = array_find($dishes, static fn (mixed $id): bool => is_int($id) && has_post_thumbnail($id));

        return is_int($pictured) ? (int) get_post_thumbnail_id($pictured) : 0;
    }

    private static function photo(int $id): ?Image
    {
        return $id > 0 ? Timber::get_image($id) : null;
    }
}
