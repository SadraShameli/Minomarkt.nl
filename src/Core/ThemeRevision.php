<?php

declare(strict_types=1);

namespace App\Core;

final class ThemeRevision
{
    public static function current(): ?string
    {
        $file = get_stylesheet_directory() . '/.release-revision';
        if (!is_readable($file)) {
            return null;
        }
        $revision = trim((string) file_get_contents($file));

        return $revision !== '' ? $revision : null;
    }
}
