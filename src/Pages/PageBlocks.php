<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class PageBlocks
{
    private const string LINK_FIELD = 'button_link';

    /**
     * @param list<PageBlock> $blocks
     */
    private function __construct(private array $blocks)
    {
    }

    public static function of(\WP_Post $page): self
    {
        $blocks = array_map(static fn (array $block): PageBlock => new PageBlock($block), parse_blocks($page->post_content));

        return new self(array_values(array_filter($blocks, static fn (PageBlock $block): bool => !$block->isEmpty())));
    }

    public function first(string $name): ?PageBlock
    {
        return array_find($this->blocks, static fn (PageBlock $block): bool => $block->name === $name);
    }

    public function linkingTo(string $name, string $path): ?PageBlock
    {
        return array_find(
            $this->blocks,
            static fn (PageBlock $block): bool => $block->name === $name && trim((string) wp_parse_url($block->link(self::LINK_FIELD)->url, PHP_URL_PATH), '/') === $path,
        );
    }

    /**
     * @return list<PageBlock>
     */
    public function except(?PageBlock ...$used): array
    {
        return array_values(array_filter($this->blocks, static fn (PageBlock $block): bool => !in_array($block, $used, true)));
    }
}
