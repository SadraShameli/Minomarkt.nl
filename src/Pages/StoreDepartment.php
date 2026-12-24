<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\FooterPartner;
use App\Photos\LibraryPhoto;
use App\Photos\Photo;
use App\Photos\ThemePhoto;

final readonly class StoreDepartment
{
    /**
     * @param list<FooterPartner> $partners
     */
    private function __construct(
        public PageItem $item,
        public ?Photo $photo,
        public array $partners,
    ) {
    }

    /**
     * @param list<FooterPartner> $partners
     * @return list<self>
     */
    public static function listOf(PageBlock $block, array $partners): array
    {
        return array_map(static fn (PageItem $item): self => new self(
            $item,
            LibraryPhoto::of($item->photo) ?? ThemePhoto::forDrawing($item->drawing),
            $item->drawing === Drawing::Parcel ? $partners : [],
        ), PageItem::listOf($block));
    }
}
