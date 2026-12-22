<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class ListChoices
{
    /**
     * @param list<ListChoice> $items
     */
    public function __construct(
        public string $label,
        public string $parameter,
        public array $items,
    ) {
    }

    public function active(): string
    {
        return array_find($this->items, static fn (ListChoice $choice): bool => $choice->isActive)->value ?? '';
    }
}
