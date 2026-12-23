<?php

declare(strict_types=1);

namespace App\Photos;

final readonly class PhotoFile
{
    public function __construct(
        public string $name,
        public int $width,
        public int $height,
        public int $bytes,
    ) {
    }

    public function pixels(): int
    {
        return $this->width * $this->height;
    }
}
