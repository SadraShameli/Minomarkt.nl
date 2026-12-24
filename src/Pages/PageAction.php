<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class PageAction
{
    private const string TEXT_TYPE = 'link';

    private function __construct(
        public PageLink $link,
        public bool $isText,
    ) {
    }

    public static function to(PageLink $link, bool $isText = false): self
    {
        return new self($link, $isText);
    }

    public static function fromFields(FieldReader $fields, string $field = 'button_link'): ?self
    {
        $link = $fields->link($field);

        return $link->url === '' || $link->title === '' ? null : new self($link, $fields->text('button_type') === self::TEXT_TYPE);
    }

    /**
     * @return list<self>
     */
    public static function listOf(?PageBlock $block, string $repeater = 'buttons', string $field = 'button_link'): array
    {
        return $block === null ? [] : array_values(array_filter(array_map(
            static fn (PageRow $row): ?self => self::fromFields($row, $field),
            $block->rows($repeater),
        )));
    }
}
