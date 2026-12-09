<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

final readonly class MenuDesign
{
    /**
     * @param array<string, list<int>|string|bool|array{url: string, width: int, height: int}|null> $values
     */
    public function __construct(
        public int $id,
        public string $slug,
        public string $title,
        public MenuVariantKind $kind,
        public array $values,
    ) {
    }

    /**
     * @return array{id: int, slug: string, title: string, variant: string, values: array<string, list<int>|string|bool|array{url: string, width: int, height: int}|null>}
     */
    public function payload(): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'title' => $this->title,
            'variant' => $this->kind->value,
            'values' => $this->values,
        ];
    }
}
