<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class MenuFact
{
    private function __construct(
        public string $title,
        public string $text,
        public ?PageAction $action,
        public ?Drawing $drawing,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(?PageBlock $block): array
    {
        return array_map(static fn (PageRow $row): self => new self(
            $row->text('title'),
            $row->html('content'),
            PageAction::fromFields($row),
            self::drawing($row->text('icon')),
        ), $block?->rows('icons') ?? []);
    }

    private static function drawing(string $icon): ?Drawing
    {
        return match ($icon) {
            'map-pin' => Drawing::Bag,
            'info' => Drawing::Wheat,
            'user' => Drawing::Cloche,
            default => Drawing::forIcon($icon),
        };
    }
}
