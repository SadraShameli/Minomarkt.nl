<?php

declare(strict_types=1);

namespace App\Helpers;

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

        return is_int($id) ? Timber::get_image($id) : null;
    }
}
