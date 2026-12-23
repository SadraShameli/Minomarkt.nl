<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class MenuFact
{
    private const array MENU_DRAWINGS = ['map-pin' => Drawing::Bag, 'info' => Drawing::Wheat, 'user' => Drawing::Cloche];

    private function __construct(
        public string $title,
        public string $text,
        public ?PageAction $action,
        public ?Drawing $drawing,
    ) {
    }

    /**
     * @param array<string, Drawing> $drawings
     * @return list<self>
     */
    public static function listOf(?PageBlock $block, array $drawings = self::MENU_DRAWINGS): array
    {
        return array_map(static fn (PageRow $row): self => new self(
            $row->text('title'),
            $row->html('content'),
            PageAction::fromFields($row),
            $drawings[$row->text('icon')] ?? Drawing::forIcon($row->text('icon')),
        ), $block?->rows('icons') ?? []);
    }
}
