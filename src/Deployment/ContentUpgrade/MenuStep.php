<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Addresses\SitePage;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Pages\MenuPhotos;
use App\ThirdParty\ACF\Blocks\BlockShopHero;
use App\ThirdParty\ACF\Blocks\BlockSplitContent;

final readonly class MenuStep implements ContentUpgradeStep
{
    /** @var list<string> */
    private const array OPENING = ['mino-king-kebab-special', 'kalfsdoner', 'mino-burger-speciaal'];

    /** @var list<string> */
    private const array ORDER = ['mino-steak-special', 'chickenburger'];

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
        foreach ([[BlockShopHero::class, self::OPENING], [BlockSplitContent::class, self::ORDER]] as [$type, $dishes]) {
            $page->replace($page->block($type)->fill(MenuPhotos::FIELD, self::idsOf($dishes)));
        }

        $page->save();
    }

    /**
     * @param list<string> $slugs
     * @return list<string>
     */
    private static function idsOf(array $slugs): array
    {
        $dishes = array_filter(
            array_map(static fn (string $slug): ?\WP_Post => get_page_by_path($slug, OBJECT, PostType::Product->value), $slugs),
            static fn (?\WP_Post $dish): bool => $dish?->post_status === PostStatus::Publish->value,
        );

        return array_map(strval(...), array_values(array_column($dishes, 'ID')));
    }

    private static function page(): PageDraft
    {
        return PageDraft::open(PageSettingsStep::pageId(SitePage::Menu), 'Menu');
    }
}
