<?php

declare(strict_types=1);

namespace App\Helpers;

final class ReviewAttribution
{
    public static function distinct(string $name, string $attribution): string
    {
        return self::normalized($name) === self::normalized($attribution) ? '' : trim($attribution);
    }

    private static function normalized(string $value): string
    {
        return mb_strtolower(sanitize_text_field(wp_specialchars_decode($value, ENT_QUOTES)));
    }
}
