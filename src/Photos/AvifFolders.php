<?php

declare(strict_types=1);

namespace App\Photos;

final class AvifFolders
{
    public const string ROOT = '/mino-avif';

    public static function removeUnused(): void
    {
        foreach (self::matching('*') as $folder) {
            $record = AvifRecord::of((int) basename($folder));
            if ($record === null || !$record->isIn($folder)) {
                self::remove($folder);
            }
        }
    }

    public static function removeAllOf(int $photoId): void
    {
        array_map(self::remove(...), self::matching($photoId . '-*'));
    }

    /**
     * @return list<string>
     */
    private static function matching(string $pattern): array
    {
        return glob(wp_get_upload_dir()['basedir'] . self::ROOT . '/' . $pattern, GLOB_ONLYDIR) ?: [];
    }

    private static function remove(string $folder): void
    {
        array_map(wp_delete_file(...), glob($folder . '/*') ?: []);
        rmdir($folder);
    }
}
