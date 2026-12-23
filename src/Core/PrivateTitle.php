<?php

declare(strict_types=1);

namespace App\Core;

final class PrivateTitle implements Bootable
{
    private const string TITLE_ONLY = '%s';

    public function boot(): void
    {
        add_filter('private_title_format', [$this, 'format']);
        add_filter('protected_title_format', [$this, 'format']);
    }

    public function format(string $format): string
    {
        return is_admin() ? $format : self::TITLE_ONLY;
    }
}
