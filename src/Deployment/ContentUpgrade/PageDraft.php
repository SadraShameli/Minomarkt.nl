<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Content\PageText;
use App\Core\Content\PostType;
use App\Pages\PageBlock;
use App\ThirdParty\ACF\Base\BaseBlock;

/**
 * @phpstan-import-type ParsedBlock from PageBlock
 */
final class PageDraft
{
    /**
     * @param list<ParsedBlock> $blocks
     */
    private function __construct(
        private readonly \WP_Post $page,
        private array $blocks,
    ) {
    }

    public static function open(int $pageId, string $name): self
    {
        $page = $pageId > 0 ? get_post($pageId) : null;
        if (!$page instanceof \WP_Post || $page->post_type !== PostType::Page->value) {
            throw new \RuntimeException(sprintf('The page "%s" is missing.', $name));
        }

        return new self($page, array_values(parse_blocks($page->post_content)));
    }

    /**
     * @param class-string<BaseBlock> $type
     * @param (\Closure(PageBlock): bool)|null $accepts
     */
    public function block(string $type, ?\Closure $accepts = null): BlockDraft
    {
        $index = array_find_key($this->blocks, static fn (array $block): bool => $block['blockName'] === $type::blockTypeName()
            && ($accepts === null || $accepts(new PageBlock($block))));
        if ($index === null) {
            throw new \RuntimeException(sprintf('The page "%s" misses the block "%s".', $this->page->post_title, $type::$blockTitle));
        }

        return new BlockDraft($index, $type, $this->blocks[$index]);
    }

    /**
     * @param class-string<BaseBlock> $type
     */
    public function has(string $type): bool
    {
        return array_any($this->blocks, static fn (array $block): bool => $block['blockName'] === $type::blockTypeName());
    }

    public function replace(BlockDraft $block): void
    {
        $this->blocks[$block->index] = $block->source();
    }

    /**
     * @param class-string<BaseBlock> $type
     */
    public function remove(string $type): void
    {
        $kept = [];
        $isAfterRemoved = false;
        foreach ($this->blocks as $block) {
            $isRemoved = $block['blockName'] === $type::blockTypeName();
            if (!$isRemoved && !($isAfterRemoved && $block['blockName'] === null && trim($block['innerHTML']) === '')) {
                $kept[] = $block;
            }
            $isAfterRemoved = $isRemoved;
        }
        $this->blocks = $kept;
    }

    public function save(): void
    {
        PageText::write($this->page, serialize_blocks($this->blocks));
    }
}
