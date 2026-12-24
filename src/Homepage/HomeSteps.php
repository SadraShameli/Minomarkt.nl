<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Pages\Drawing;
use App\Pages\PageBlock;
use App\Pages\PageBlocks;
use App\ThirdParty\ACF\Blocks\BlockSplitIcon;

final readonly class HomeSteps
{
    private const string NUMBER = '/^\d+\.\s*/';

    /** @var list<Drawing> */
    private const array DRAWINGS = [Drawing::Pizza, Drawing::Clock, Drawing::Bag];

    /**
     * @param list<HomeStep> $items
     */
    private function __construct(
        public string $title,
        public array $items,
    ) {
    }

    public static function of(PageBlock $block): self
    {
        $steps = [];
        foreach ($block->rows('icons') as $index => $row) {
            $drawing = self::DRAWINGS[$index] ?? null;
            if ($drawing !== null) {
                $title = $row->text('title');
                $steps[] = new HomeStep(preg_replace(self::NUMBER, '', $title) ?? $title, $row->text('content'), $drawing);
            }
        }

        return new self($block->text('title'), $steps);
    }

    public static function onFrontPage(): ?self
    {
        $page = get_post((int) get_option('page_on_front'));
        $block = $page instanceof \WP_Post ? PageBlocks::of($page)->first(BlockSplitIcon::$blockName) : null;

        return $block !== null ? self::of($block) : null;
    }
}
