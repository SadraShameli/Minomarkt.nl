<?php

declare(strict_types=1);

namespace App\Core;

final class ImageQuality implements Bootable
{
    private const int ENCODING_QUALITY = 82;

    public function boot(): void
    {
        add_filter('wp_editor_set_quality', [$this, 'encodingQuality']);
    }

    public function encodingQuality(): int
    {
        return self::ENCODING_QUALITY;
    }
}
