<?php

declare(strict_types=1);

namespace App\Pages;

final class MenuBoardContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $board = $blocks->first('menu-board');

        return [
            'opening' => PageOpening::of(null, $page),
            'drawing' => Drawing::MenuScreen,
            'board' => $board,
            'rest' => $blocks->except($board),
        ];
    }
}
