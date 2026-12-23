<?php

declare(strict_types=1);

namespace App\Photos;

use Timber\Image;
use Timber\Timber;

final readonly class LibraryPhoto implements Photo
{
    private function __construct(private Image $image, private string $size)
    {
    }

    public static function of(Image|int|null $image, string $size = 'full'): ?self
    {
        if (is_int($image)) {
            $image = $image > 0 ? Timber::get_image($image) : null;
        }

        return $image instanceof Image ? new self($image, $size) : null;
    }

    public function src(): string
    {
        return $this->image->src($this->size);
    }

    public function srcset(): string
    {
        return (string) $this->image->srcset($this->size);
    }

    public function avifSrcset(): string
    {
        $record = AvifRecord::of((int) $this->image->ID);

        return $record !== null && $record->isStored() ? $record->replaceIn($this->srcset() ?: $this->src()) : '';
    }

    public function width(): int
    {
        return (int) $this->image->width();
    }

    public function height(): int
    {
        return (int) $this->image->height();
    }
}
