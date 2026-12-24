<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\Image;
use Timber\Timber;

final class PostImage
{
    public static function of(\WP_Post $post): ?Image
    {
        $imageId = self::id($post);

        return $imageId > 0 ? Timber::get_image($imageId) : null;
    }

    private static function id(\WP_Post $post): int
    {
        $thumbnail = get_post_thumbnail_id($post);
        if (is_int($thumbnail) && $thumbnail > 0) {
            return $thumbnail;
        }

        return HeroBlockImage::firstIn($post->post_content);
    }
}
