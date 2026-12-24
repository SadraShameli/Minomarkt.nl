<?php

declare(strict_types=1);

namespace App\Helpers;

final class ResponsiveLogo
{
    public static function asset(int $width): string
    {
        return get_theme_file_uri('/assets/images/logos/mino-logo-' . $width . '.webp');
    }
}
