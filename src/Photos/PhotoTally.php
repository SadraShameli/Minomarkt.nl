<?php

declare(strict_types=1);

namespace App\Photos;

final class PhotoTally
{
    private const float AVIF_SHARE = 0.7;

    public int $widths = 0;

    public int $widthBytes = 0;

    public int $avifs = 0;

    public int $avifBytes = 0;

    public int $larger = 0;

    public function addWidth(int $bytes): void
    {
        ++$this->widths;
        $this->widthBytes += $bytes;
    }

    public function addAvif(int $bytes): void
    {
        if ($bytes > 0) {
            ++$this->avifs;
            $this->avifBytes += $bytes;
        } else {
            ++$this->larger;
        }
    }

    public function expect(StoredPhoto $photo, ?AvifRecord $record): void
    {
        $files = $photo->files();
        $full = $files[wp_basename($photo->source)];
        $bytesPerPixel = $full->pixels() > 0 ? $full->bytes / $full->pixels() : 0.0;
        foreach ($photo->missingWidths() as $width) {
            $height = (int) round($width->value * $full->height / $full->width);
            $bytes = (int) ($bytesPerPixel * $width->value * $height);
            $this->addWidth($bytes);
            $files[] = new PhotoFile($width->sizeName(), $width->value, $height, $bytes);
        }
        foreach ($files as $file) {
            if ($record === null || !$record->knows($file->name)) {
                $this->addAvif(max(1, (int) ($file->bytes * self::AVIF_SHARE)));
            }
        }
    }

    public function files(): int
    {
        return $this->widths + $this->avifs + $this->larger;
    }

    public function bytes(): int
    {
        return $this->widthBytes + $this->avifBytes;
    }
}
