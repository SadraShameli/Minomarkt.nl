<?php

declare(strict_types=1);

namespace App\Helpers;

final class HomepageHero
{
    private static ?int $imageId = null;

    public static function imageId(): int
    {
        if (self::$imageId !== null) {
            return self::$imageId;
        }

        $homepage = get_post((int) get_option('page_on_front'));

        return self::$imageId = $homepage instanceof \WP_Post ? HeroBlockImage::firstIn($homepage->post_content) : 0;
    }
}
