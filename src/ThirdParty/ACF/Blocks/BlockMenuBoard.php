<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Blocks\MenuBook\MenuFragment;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBoardPayload;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuBookCategoryFetcher;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuDesigns;
use Timber\Timber;

final class BlockMenuBoard extends BaseBlock
{
    public static string $blockName = 'menu-board';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Menu Board';

    public static string $blockIcon = 'media-document';

    public static string $blockMessage = 'Toont alle gepubliceerde menu-ontwerpen.';

    public static array $blockKeywords = ['menu', 'tv', 'drukwerk'];

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        echo MenuFragment::Board->render($is_preview, $fields, static function () use ($context): string {
            $catalog = (new MenuBookCategoryFetcher())->getAllSections();
            $context['payload'] = (string) wp_json_encode(MenuBoardPayload::build($catalog, MenuDesigns::published()), JSON_HEX_TAG);

            return (string) Timber::compile('blocks/menu-board.twig', $context);
        });
    }

    protected function addFieldsContent(): void
    {
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
