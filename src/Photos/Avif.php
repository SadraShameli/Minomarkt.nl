<?php

declare(strict_types=1);

namespace App\Photos;

final class Avif
{
    public const string MIME_TYPE = 'image/avif';

    public static function canBeMade(): bool
    {
        return wp_image_editor_supports(['mime_type' => self::MIME_TYPE])
            && \WP_Image_Editor_Imagick::test()
            && \WP_Image_Editor_Imagick::supports_mime_type(self::MIME_TYPE);
    }
}
