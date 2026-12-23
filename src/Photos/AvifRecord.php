<?php

declare(strict_types=1);

namespace App\Photos;

final readonly class AvifRecord
{
    private const string META_KEY = '_mino_avif';

    private const string VERSION = 'version';

    private const string FILES = 'files';

    private const string FOLDER = '/mino-avif/%d-%s';

    private const string EXTENSION = '.avif';

    private const int VERSION_LENGTH = 8;

    /**
     * @param array<string, int> $files
     */
    private function __construct(
        private int $photoId,
        private string $version,
        private array $files,
    ) {
    }

    public static function of(int $photoId): ?self
    {
        $stored = get_post_meta($photoId, self::META_KEY, true);
        if (!is_array($stored) || !is_string($stored[self::VERSION] ?? null) || !is_array($stored[self::FILES] ?? null)) {
            return null;
        }

        return new self($photoId, $stored[self::VERSION], array_map(intval(...), $stored[self::FILES]));
    }

    public static function current(int $photoId, string $source): self
    {
        $record = self::of($photoId);
        $version = self::versionOf($source);
        if ($record !== null && $record->version === $version) {
            return $record->isStored() ? $record : new self($photoId, $version, []);
        }
        $record?->forget();

        return new self($photoId, $version, []);
    }

    public function isFor(string $source): bool
    {
        return $this->version === self::versionOf($source);
    }

    public function knows(string $file): bool
    {
        return isset($this->files[$file]);
    }

    public function with(string $file, int $bytes): self
    {
        $record = new self($this->photoId, $this->version, [...$this->files, $file => $bytes]);
        update_post_meta($this->photoId, self::META_KEY, [self::VERSION => $record->version, self::FILES => $record->files]);

        return $record;
    }

    public function forget(): void
    {
        delete_post_meta($this->photoId, self::META_KEY);
        if ($this->isStored()) {
            array_map(wp_delete_file(...), glob($this->folder() . '/*' . self::EXTENSION) ?: []);
            rmdir($this->folder());
        }
    }

    public function isStored(): bool
    {
        return is_dir($this->folder());
    }

    public function count(): int
    {
        return count(array_filter($this->files));
    }

    public function bytes(): int
    {
        return array_sum($this->files);
    }

    public function path(string $file): string
    {
        return $this->folder() . '/' . $file . self::EXTENSION;
    }

    public function replaceIn(string $srcset): string
    {
        $folder = set_url_scheme(wp_get_upload_dir()['baseurl']) . $this->subfolder() . '/';
        $replaced = array_map(function (string $source) use ($folder): string {
            [$url, $width] = explode(' ', $source) + ['', ''];
            $file = rawurldecode(wp_basename($url));

            return ($this->files[$file] ?? 0) > 0 ? trim($folder . rawurlencode($file) . self::EXTENSION . ' ' . $width) : $source;
        }, explode(', ', $srcset));
        $result = implode(', ', $replaced);

        return $result === $srcset ? '' : $result;
    }

    private function folder(): string
    {
        return wp_get_upload_dir()['basedir'] . $this->subfolder();
    }

    private function subfolder(): string
    {
        return sprintf(self::FOLDER, $this->photoId, $this->version);
    }

    private static function versionOf(string $source): string
    {
        clearstatcache(true, $source);

        return substr(md5(filemtime($source) . '-' . filesize($source)), 0, self::VERSION_LENGTH);
    }
}
