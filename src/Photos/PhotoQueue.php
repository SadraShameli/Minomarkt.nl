<?php

declare(strict_types=1);

namespace App\Photos;

final class PhotoQueue
{
    private const string META_KEY = '_mino_photo_waiting';

    public static function add(int $photoId): void
    {
        update_post_meta($photoId, self::META_KEY, 1);
    }

    /**
     * @param positive-int $photoId
     */
    public static function remove(int $photoId): void
    {
        delete_post_meta($photoId, self::META_KEY);
    }

    /**
     * @return list<positive-int>
     */
    public static function waiting(): array
    {
        return self::ids(self::META_KEY);
    }

    /**
     * @return list<positive-int>
     */
    public static function everyPhoto(): array
    {
        return self::ids('');
    }

    /**
     * @return list<positive-int>
     */
    private static function ids(string $metaKey): array
    {
        $photos = new \WP_Query([
            'post_type' => 'attachment',
            'post_status' => 'any',
            'post_mime_type' => implode(',', StoredPhoto::MIME_TYPES),
            'posts_per_page' => -1,
            'fields' => 'ids',
            'orderby' => 'ID',
            'order' => 'DESC',
            'meta_key' => $metaKey,
        ]);

        return array_values(array_filter($photos->posts ?? [], static fn (mixed $id): bool => is_int($id) && $id > 0));
    }
}
