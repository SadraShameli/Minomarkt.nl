<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Pages\PageBlock;
use App\Pages\PageBlocks;
use App\ThirdParty\ACF\Blocks\BlockProductOverview;

final class CataloguePage
{
    private const string OPTION = 'product_overview_page';

    private static ?PageBlocks $blocks = null;

    public static function post(): ?\WP_Post
    {
        $page = get_field(self::OPTION, 'option');

        return $page instanceof \WP_Post ? $page : null;
    }

    public static function blocks(): ?PageBlocks
    {
        $page = self::post();

        return $page === null ? null : self::$blocks ??= PageBlocks::of($page);
    }

    public static function overview(): ?PageBlock
    {
        return self::blocks()?->first(BlockProductOverview::$blockName);
    }
}
