<?php

declare(strict_types=1);

namespace App\Listing;

use Timber\Image;

final readonly class ListRow
{
    public function __construct(
        public string $value,
        public string $name,
        public string $url,
        public bool $isActive,
        public ?int $count = null,
        public ?Image $photo = null,
        public string $drawing = '',
    ) {
    }
}
