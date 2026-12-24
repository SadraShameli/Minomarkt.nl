<?php

declare(strict_types=1);

namespace App\Photos;

use Timber\Image;
use Timber\Timber;

final readonly class LibraryPhoto
{
    private const int WIDEST = 2048;

    private function __construct(
        private Image $image,
        private string $size,
        private Srcset $sources,
    ) {
    }

    public static function large(?Image $image): ?self
    {
        return self::of($image, upTo: self::WIDEST);
    }

    public static function of(Image|int|null $image, string $size = 'full', int $from = 0, int $upTo = PHP_INT_MAX): ?self
    {
        if (is_int($image)) {
            $image = $image > 0 ? Timber::get_image($image) : null;
        }

        return $image instanceof Image
            ? new self($image, $size, Srcset::parse((string) $image->srcset($size))->between($from, $upTo))
            : null;
    }

    public function src(): string
    {
        return $this->image->src($this->size);
    }

    public function srcset(): string
    {
        return ($this->avifSrcset() !== '' ? $this->sources->forFallback() : $this->sources)->text();
    }

    public function avifSrcset(): string
    {
        $record = AvifRecord::of((int) $this->image->ID);

        return $record !== null && $record->isStored() ? $record->replaceIn($this->sources->text() ?: $this->src()) : '';
    }

    public function width(): int
    {
        return (int) $this->image->width();
    }

    public function height(): int
    {
        return (int) $this->image->height();
    }

    public function alt(): string
    {
        return (string) $this->image->alt();
    }
}
