<?php

declare(strict_types=1);

namespace App\Core;

final class ImageQuality implements Bootable
{
    private const int MIN_SOURCE_WIDTH = 768;

    private const int ENCODING_QUALITY = 82;

    private const string WIDTH_DESCRIPTOR = 'w';

    public function boot(): void
    {
        add_filter('wp_calculate_image_srcset', [$this, 'dropLowResolutionSources']);
        add_filter('wp_editor_set_quality', [$this, 'encodingQuality']);
    }

    public function encodingQuality(): int
    {
        return self::ENCODING_QUALITY;
    }

    /**
     * @param array<int, array{url: string, descriptor: string, value: int}>|false $sources
     * @return array<int, array{url: string, descriptor: string, value: int}>|false
     */
    public function dropLowResolutionSources(array|false $sources): array|false
    {
        if (!is_array($sources) || $sources === []) {
            return $sources;
        }

        $kept = array_filter(
            $sources,
            static fn (array $source): bool => $source['descriptor'] !== self::WIDTH_DESCRIPTOR || (int) $source['value'] >= self::MIN_SOURCE_WIDTH,
        );

        if ($kept !== []) {
            return $kept;
        }

        $largestKey = array_key_first($sources);
        foreach ($sources as $key => $source) {
            if ((int) $source['value'] > (int) $sources[$largestKey]['value']) {
                $largestKey = $key;
            }
        }

        return [$largestKey => $sources[$largestKey]];
    }
}
