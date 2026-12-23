<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Content\PostType;
use App\Helpers\PostImage;
use Timber\Image;

final class DishPhoto
{
    public static function of(string $slug): ?Image
    {
        EdgeCacheTag::ProductCatalogue->tag();
        $dish = get_page_by_path($slug, OBJECT, PostType::Product->value);

        return $dish instanceof \WP_Post ? PostImage::of($dish) : null;
    }
}
