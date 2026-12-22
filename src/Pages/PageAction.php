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

    public static function fromFields(FieldReader $fields): ?self
    {
        $link = $fields->link('button_link');

        return $link->url === '' || $link->title === '' ? null : new self($link, $fields->text('button_type') === self::TEXT_TYPE);
    }

    /**
     * @return list<self>
     */
    public static function listOf(?PageBlock $block, string $repeater = 'buttons'): array
    {
        return $block === null ? [] : array_values(array_filter(array_map(self::fromFields(...), $block->rows($repeater))));
    }
}
