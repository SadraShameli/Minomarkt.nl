<?php

declare(strict_types=1);

namespace App\Core;

final class ThemeRevision
{
    private static ?string $revision = null;

    public static function current(): ?string
    {
        self::$revision ??= self::read();

        return self::$revision !== '' ? self::$revision : null;
    }

    private static function read(): string
    {
        $file = get_stylesheet_directory() . '/.release-revision';
        if (!is_readable($file)) {
            return '';
        }

        return trim((string) file_get_contents($file));
    }
}
