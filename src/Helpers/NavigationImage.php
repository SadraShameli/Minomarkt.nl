<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheTag;
use App\ThirdParty\Bundle\Bundle;
use Timber\Image;
use Timber\MenuItem;
use Timber\Timber;

final class NavigationImage
{
    public const string FIELD = 'navigation_image';

    public static function of(MenuItem $item): ?Image
    {
        $value = get_field(self::FIELD, $item->ID);
        $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

        if (!is_int($id)) {
            return null;
        }

        EdgeCacheTag::BundleNavigation->tag();
        $package = array_find(Bundle::published(), static fn (Bundle $bundle): bool => $bundle->imageId === $id);

        return $package !== null ? $package->squareImage() : Timber::get_image($id);
    }
}
