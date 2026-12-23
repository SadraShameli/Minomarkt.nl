<?php

declare(strict_types=1);

namespace App\Photos;

final readonly class PhotoCopier
{
    private const string UNFINISHED = '.part.avif';

    public function __construct(
        private PhotoTally $made,
        private ?float $endsAt = null,
    ) {
    }

    public static function within(PhotoTally $made, int $seconds): self
    {
        return new self($made, $seconds > 0 ? microtime(true) + $seconds : null);
    }

    public function hasTime(): bool
    {
        return $this->endsAt === null || microtime(true) < $this->endsAt;
    }

    public function complete(StoredPhoto $photo): bool
    {
        foreach ($photo->missingWidths() as $width) {
            if (!$this->hasTime()) {
                return false;
            }
            $before = $photo->extraWidthBytes();
            $photo = $photo->addWidth($width);
            $this->made->addWidth($photo->extraWidthBytes() - $before);
        }

        $record = AvifRecord::current($photo->id, $photo->source);
        foreach ($photo->files() as $file) {
            if ($record->knows($file->name)) {
                continue;
            }
            if (!$this->hasTime()) {
                return false;
            }
            $bytes = $this->write($photo, $record, $file);
            $record = $record->with($file->name, $bytes);
            $this->made->addAvif($bytes);
        }

        return true;
    }

    private function write(StoredPhoto $photo, AvifRecord $record, PhotoFile $file): int
    {
        $origin = $photo->originOf($file);
        if ($origin === null) {
            return 0;
        }

        $target = $record->path($file->name);
        if (!wp_mkdir_p(dirname($target))) {
            throw PhotoCopyFailed::notWritable(dirname($target));
        }

        $unfinished = $target . self::UNFINISHED;
        $bytes = AvifEditor::write($origin, $unfinished, $file);
        if ($file->bytes > 0 && $bytes >= $file->bytes) {
            wp_delete_file($unfinished);

            return 0;
        }
        if (!rename($unfinished, $target)) {
            throw PhotoCopyFailed::notWritable($target);
        }

        return $bytes;
    }
}
