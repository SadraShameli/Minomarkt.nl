<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\MenuItem;

final class NavigationOverview
{
    public const string FIELD = 'navigation_overview_label';

    public static function label(MenuItem $item): string
    {
        $value = get_field(self::FIELD, $item->ID);
        $label = is_string($value) ? trim($value) : '';

        return $label !== '' ? $label : __('Bekijk alles', 'minomarkt');
    }
}
