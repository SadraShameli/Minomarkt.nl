<?php

declare(strict_types=1);

namespace App\Photos;

final readonly class StoredPhoto
{
    /** @var list<string> */
    public const array MIME_TYPES = ['image/webp', 'image/jpeg', 'image/png'];

    /**
     * @param positive-int         $id
     * @param array<string, mixed> $metadata
     */
    private function __construct(
        public int $id,
        public string $source,
        private array $metadata,
    ) {
    }

    /**
     * @param positive-int $id
     */
    public static function find(int $id): ?self
    {
        $source = get_attached_file($id);
        $metadata = wp_get_attachment_metadata($id);
        if (!is_string($source) || !is_file($source) || !is_array($metadata) || !in_array(get_post_mime_type($id), self::MIME_TYPES, true)) {
            return null;
        }

        return new self($id, $source, $metadata);
    }

    /**
     * @return list<PhotoWidth>
     */
    public function missingWidths(): array
    {
        return array_values(array_filter(
            PhotoWidth::cases(),
            fn (PhotoWidth $width): bool => (int) ($this->metadata['width'] ?? 0) > $width->value && !isset($this->metadata['sizes'][$width->sizeName()]),
        ));
    }

    /**
     * @return array<string, PhotoFile>
     */
    public function files(): array
    {
        $files = [];
        foreach ([['file' => wp_basename($this->source)] + $this->metadata, ...array_values($this->metadata['sizes'] ?? [])] as $size) {
            $name = (string) ($size['file'] ?? '');
            if ($name !== '') {
                $files[$name] = new PhotoFile($name, (int) ($size['width'] ?? 0), (int) ($size['height'] ?? 0), (int) ($size['filesize'] ?? 0));
            }
        }

        return $files;
    }

    public function originOf(PhotoFile $file): ?string
    {
        $size = wp_getimagesize($this->source);
        if (is_array($size) && $file->width < $size[0] && $file->height <= $size[1]) {
            return $this->source;
        }
        $own = path_join(dirname($this->source), $file->name);

        return is_file($own) ? $own : null;
    }

    public function addWidth(PhotoWidth $width): self
    {
        $editor = wp_get_image_editor($this->source);
        if ($editor instanceof \WP_Error) {
            throw PhotoCopyFailed::because($this->source, $editor);
        }
        $made = $editor->multi_resize([$width->sizeName() => ['width' => $width->value, 'height' => 0, 'crop' => false]]);
        if (!isset($made[$width->sizeName()])) {
            throw PhotoCopyFailed::notWritable(sprintf('%s (%d)', wp_basename($this->source), $width->value));
        }

        $metadata = $this->metadata;
        $metadata['sizes'][$width->sizeName()] = $made[$width->sizeName()];
        wp_update_attachment_metadata($this->id, $metadata);

        return new self($this->id, $this->source, $metadata);
    }

    public function extraWidthBytes(): int
    {
        return array_sum(array_map(
            fn (PhotoWidth $width): int => (int) ($this->metadata['sizes'][$width->sizeName()]['filesize'] ?? 0),
            PhotoWidth::cases(),
        ));
    }
}
