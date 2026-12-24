<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\PostImage;
use Timber\Image;

final class DishPhoto
{
    /**
     * @param array<array-key, mixed> $dishes
     * @return array<int, Image>
     */
    public static function chosen(array $dishes): array
    {
        EdgeCacheTag::ProductCatalogue->tag();
        $ids = array_values(array_unique(array_map(intval(...), array_filter($dishes, is_numeric(...)))));
        _prime_post_caches($ids, false);

        return self::photosOf(array_map(get_post(...), $ids));
    }

    /**
     * @param list<string> $slugs
     * @return array<int, Image>
     */
    public static function named(array $slugs): array
    {
        EdgeCacheTag::ProductCatalogue->tag();

        return self::photosOf(array_map(static fn (string $slug): ?\WP_Post => get_page_by_path($slug, OBJECT, PostType::Product->value), $slugs));
    }

    /**
     * @param list<\WP_Post|null> $dishes
     * @return array<int, Image>
     */
    private static function photosOf(array $dishes): array
    {
        $photos = [];
        foreach ($dishes as $dish) {
            $photo = $dish !== null && $dish->post_type === PostType::Product->value && $dish->post_status === PostStatus::Publish->value ? PostImage::of($dish) : null;
            if ($photo !== null) {
                $photos[$dish->ID] = $photo;
            }
        }

        return $photos;
    }
}
