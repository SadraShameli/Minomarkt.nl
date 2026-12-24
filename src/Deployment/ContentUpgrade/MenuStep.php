<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Config\OptionsRepository;
use App\Pages\DishPhoto;
use App\Pages\MenuPhotos;
use App\ThirdParty\ACF\Blocks\BlockShopHero;
use App\ThirdParty\ACF\Blocks\BlockSplitContent;

final readonly class MenuStep implements ContentUpgradeStep
{
    public function name(): string
    {
        return 'menu';
    }

    public function pending(): array
    {
        $page = self::page();

        return array_values(array_filter([
            $page->block(BlockShopHero::class)->knows(MenuPhotos::FIELD) ? '' : __('Menu, blok "Shop Hero": de gerechten van de foto\'s bovenaan in het blok zetten.', 'minomarkt'),
            $page->block(BlockSplitContent::class)->knows(MenuPhotos::FIELD) ? '' : __('Menu, blok "Split Content": de gerechten van de foto\'s naast de tekst in het blok zetten.', 'minomarkt'),
        ]));
    }

    public function run(): void
    {
        $page = self::page();
        foreach ([[BlockShopHero::class, MenuPhotos::Opening], [BlockSplitContent::class, MenuPhotos::Order]] as [$type, $photos]) {
            $block = $page->block($type);
            if (!$block->knows(MenuPhotos::FIELD)) {
                $page->replace($block->set(MenuPhotos::FIELD, array_map(strval(...), array_keys(DishPhoto::named($photos->usualDishes())))));
            }
        }

        $page->save();
    }

    private static function page(): PageDraft
    {
        return PageDraft::open(OptionsRepository::instance()->restaurant()->menuPageId(), 'Menu');
    }
}
