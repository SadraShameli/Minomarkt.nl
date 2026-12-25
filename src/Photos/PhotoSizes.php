<?php

declare(strict_types=1);

namespace App\Photos;

final class PhotoSizes
{
    private const string AUTO = 'auto, ';

    private const float SAME_SHAPE = 1.02;

    private const int BROWSER_TEXT_SIZE = 16;

    /**
     * @param array<int|string, string|array{string, string}> $places
     */
    public static function of(LibraryPhoto $photo, array $places, float $boxShape = 0.0, bool $isLazy = true): string
    {
        $shape = $photo->height() > 0 ? $photo->width() / $photo->height() : 1.0;
        $crop = $boxShape > 0 ? max(1.0, $shape / $boxShape) : 1.0;
        $isCropped = $crop > self::SAME_SHAPE || array_any($places, static fn (string|array $place): bool => is_array($place));
        $sizes = [];
        foreach ($places as $upTo => $place) {
            $width = is_array($place)
                ? sprintf('max(%s, %s)', $place[0], self::times($shape, $place[1]))
                : ($crop > self::SAME_SHAPE ? self::times($crop, $place) : $place);
            $sizes[] = is_int($upTo) ? sprintf('(max-width: %sem) %s', $upTo / self::BROWSER_TEXT_SIZE, $width) : $width;
        }

        return ($isLazy && !$isCropped ? self::AUTO : '') . implode(', ', $sizes);
    }

    private static function times(float $factor, string $length): string
    {
        return sprintf('calc(%s * (%s))', round($factor, 3), $length);
    }
}
