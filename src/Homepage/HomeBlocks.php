<?php

declare(strict_types=1);

namespace App\Homepage;

final readonly class HomeBlocks
{
    private const string PREFIX = 'acf/block-';

    /**
     * @param list<HomeBlock> $blocks
     */
    private function __construct(private array $blocks)
    {
    }

    public static function of(\WP_Post $page): self
    {
        $blocks = [];
        foreach (parse_blocks($page->post_content) as $block) {
            $name = $block['blockName'] ?? null;
            $data = $block['attrs']['data'] ?? null;
            if (is_string($name) && str_starts_with($name, self::PREFIX) && is_array($data)) {
                $blocks[] = new HomeBlock(substr($name, strlen(self::PREFIX)), $data);
            }
        }

        return new self($blocks);
    }

    public function first(string $name): ?HomeBlock
    {
        return array_find($this->blocks, static fn (HomeBlock $block): bool => $block->name === $name);
    }

    public function linkingTo(string $name, string $path): ?HomeBlock
    {
        return array_find(
            $this->blocks,
            static fn (HomeBlock $block): bool => $block->name === $name && trim((string) wp_parse_url($block->link('button_link')->url, PHP_URL_PATH), '/') === $path,
        );
    }
}
