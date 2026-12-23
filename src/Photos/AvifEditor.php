<?php

declare(strict_types=1);

namespace App\Photos;

final class AvifEditor extends \WP_Image_Editor_Imagick
{
    private const int QUALITY = 60;

    /** @var array<string, string> */
    private const array ENCODER = [
        'heic:speed' => '5',
        'heic:chroma' => '444',
    ];

    public static function write(string $source, string $target, PhotoFile $size): int
    {
        $editor = new self($source);
        self::check($source, $editor->load());
        $current = $editor->get_size();
        if ($current['width'] !== $size->width || $current['height'] !== $size->height) {
            self::check($source, $editor->resize($size->width, $size->height, true));
        }
        self::check($source, $editor->save($target, Avif::MIME_TYPE));

        return (int) filesize($target);
    }

    /**
     * @param int|null $quality
     * @param array<string, int> $dims
     */
    public function set_quality($quality = null, $dims = []): bool
    {
        $this->quality = self::QUALITY;
        foreach (self::ENCODER as $option => $value) {
            $this->image->setOption($option, $value);
        }
        $this->image->setImageCompressionQuality(self::QUALITY);
        $this->image->setCompressionQuality(self::QUALITY);

        return true;
    }

    private static function check(string $source, mixed $result): void
    {
        if ($result instanceof \WP_Error) {
            throw PhotoCopyFailed::because($source, $result);
        }
    }
}
