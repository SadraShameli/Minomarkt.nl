<?php

declare(strict_types=1);

namespace App\Photos;

use App\Cli\Cache\EdgeCacheFlusher;
use App\Core\Bootable;

final class PhotoLibrary implements Bootable
{
    public function boot(): void
    {
        add_action('after_setup_theme', [$this, 'registerWidths']);
        add_filter('wp_update_attachment_metadata', [$this, 'queueChangedPhoto'], 10, 2);
        add_action('delete_attachment', [$this, 'forget']);
        add_filter('wp_content_img_tag', [$this, 'offerAvif'], 10, 3);
    }

    public function registerWidths(): void
    {
        foreach (PhotoWidth::cases() as $width) {
            add_image_size($width->sizeName(), $width->value);
        }
    }

    /**
     * @param array<string, mixed> $metadata
     * @param positive-int         $photoId
     * @return array<string, mixed>
     */
    public function queueChangedPhoto(array $metadata, int $photoId): array
    {
        $source = get_attached_file($photoId);
        if (!in_array(get_post_mime_type($photoId), StoredPhoto::MIME_TYPES, true) || !is_string($source) || !is_file($source)) {
            return $metadata;
        }

        $record = AvifRecord::of($photoId);
        if ($record !== null && !$record->isFor($source)) {
            AvifRecord::withdraw($photoId);
            (new EdgeCacheFlusher())->flush();
        }
        PhotoQueue::add($photoId);

        return $metadata;
    }

    public function forget(int $photoId): void
    {
        AvifFolders::removeAllOf($photoId);
    }

    public function offerAvif(string $image, string $context, int $photoId): string
    {
        $record = $photoId > 0 ? AvifRecord::of($photoId) : null;
        $tag = new \WP_HTML_Tag_Processor($image);
        if ($record === null || !$record->isStored() || !$tag->next_tag(['tag_name' => 'img'])) {
            return $image;
        }

        $avif = $record->replaceIn((string) ($tag->get_attribute('srcset') ?? $tag->get_attribute('src')));
        if ($avif === '') {
            return $image;
        }

        $sizes = $tag->get_attribute('sizes');

        return sprintf(
            '<picture class="mino-photo"><source type="%s" srcset="%s"%s>%s</picture>',
            esc_attr(Avif::MIME_TYPE),
            esc_attr($avif),
            is_string($sizes) ? sprintf(' sizes="%s"', esc_attr($sizes)) : '',
            $image,
        );
    }
}
