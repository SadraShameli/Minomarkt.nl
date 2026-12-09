<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\Image;

final readonly class ResponsiveLogo
{
    private const string SOURCE_FILE = '2025/12/Mino-Logo.svg';
    private const string SOURCE_HASH = '8f01872bae9cace091b996e4d8a255db4d5d60089846cf41b0a459e144094a38';
    private const array WIDTHS = [200, 400, 600, 1200];

    private function __construct(
        public string $src,
        public string $srcset,
        public string $sizes,
        public ?int $width,
        public ?int $height,
        public string $alt,
    ) {
    }

    public static function build(Image $image, string $sizes = '114px'): self
    {
        $alt = HtmlText::plain($image->alt() ?: get_bloginfo('name'));
        if (self::isApprovedSource($image->ID)) {
            return new self(
                src: self::asset(self::WIDTHS[0]),
                srcset: implode(', ', array_map(static fn (int $width): string => self::asset($width) . ' ' . $width . 'w', self::WIDTHS)),
                sizes: $sizes,
                width: 1280,
                height: 543,
                alt: $alt,
            );
        }

        $source = wp_get_attachment_image_src($image->ID, 'medium');

        return new self(
            src: $source !== false ? $source[0] : $image->src(),
            srcset: $image->srcset('medium') ?? '',
            sizes: $sizes,
            width: $source !== false && $source[1] > 0 ? $source[1] : $image->width(),
            height: $source !== false && $source[2] > 0 ? $source[2] : $image->height(),
            alt: $alt,
        );
    }

    private static function isApprovedSource(int $attachmentId): bool
    {
        if (get_post_meta($attachmentId, '_wp_attached_file', true) !== self::SOURCE_FILE) {
            return false;
        }

        $path = get_attached_file($attachmentId);

        return is_string($path) && is_readable($path) && hash_file('sha256', $path) === self::SOURCE_HASH;
    }

    public static function asset(int $width): string
    {
        return get_theme_file_uri('/assets/images/logos/mino-logo-' . $width . '.webp');
    }
}
