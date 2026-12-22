<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\FooterPartner;

final readonly class StoreDepartment
{
    /**
     * @param list<FooterPartner> $partners
     */
    private function __construct(
        public PageItem $item,
        public ?DepartmentPhoto $photo,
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
            DepartmentPhoto::forDrawing($item->drawing),
            $item->drawing === Drawing::Parcel ? $partners : [],
        ), PageItem::listOf($block));
    }
}
