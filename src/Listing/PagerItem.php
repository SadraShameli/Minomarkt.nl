<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class PagerItem
{
    private function __construct(
        public PagerRoom $room,
        public int $page,
        public string $url,
        public bool $isCurrent,
    ) {
    }

    public static function page(PagerRoom $room, int $page, string $url, bool $isCurrent): self
    {
        return new self($room, $page, $url, $isCurrent);
    }

    public static function gap(PagerRoom $room): self
    {
        return new self($room, 0, '', false);
    }

    public function isGap(): bool
    {
        return $this->page === 0;
    }
}
