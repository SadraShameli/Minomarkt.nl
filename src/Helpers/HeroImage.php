<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\Timber;

final class HeroImage
{
    private const int IMAGE_HEIGHT = 640;

    private const int COMPACT_IMAGE_HEIGHT = 360;

    /**
     * @return array{heroImage: \Timber\Image|null, heroImageSizes: string}
     */
    public static function context(int $imageId, bool $compact): array
    {
        $image = $imageId > 0 ? Timber::get_image($imageId) : null;
        $sizes = '100vw';

        if ($image !== null && ($image->height() ?? 0) > 0) {
            $height = $compact ? self::COMPACT_IMAGE_HEIGHT : self::IMAGE_HEIGHT;
            $coverWidth = (int) ceil($height * ($image->width() ?? 0) / $image->height());
            $sizes = '(min-width: 992px) max(50vw, ' . $coverWidth . 'px), 100vw';
        }

        return ['heroImage' => $image, 'heroImageSizes' => $sizes];
    }
}
