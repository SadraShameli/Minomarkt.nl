<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Editor;

use App\Core\StorefrontPage;
use App\Forms\Definition\CateringTimes;
use App\Homepage\DishOpening;
use App\Homepage\HomeFact;
use App\Pages\CateringAmounts;
use App\Pages\MenuPhotos;
use App\Pages\PageItem;
use App\Pages\PageQuestions;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Blocks\BlockAccordion;
use App\ThirdParty\ACF\Blocks\BlockBundle;
use App\ThirdParty\ACF\Blocks\BlockCompanyDetails;
use App\ThirdParty\ACF\Blocks\BlockCounter;
use App\ThirdParty\ACF\Blocks\BlockForm;
use App\ThirdParty\ACF\Blocks\BlockGoogleMap;
use App\ThirdParty\ACF\Blocks\BlockHeroHeaderCompact;
use App\ThirdParty\ACF\Blocks\BlockImageGrid;
use App\ThirdParty\ACF\Blocks\BlockKnowledgeBase;
use App\ThirdParty\ACF\Blocks\BlockLatestArticles;
use App\ThirdParty\ACF\Blocks\BlockMenuBook;
use App\ThirdParty\ACF\Blocks\BlockOrderingFacts;
use App\ThirdParty\ACF\Blocks\BlockPhotoGallery;
use App\ThirdParty\ACF\Blocks\BlockProductOverview;
use App\ThirdParty\ACF\Blocks\BlockProductSelection;
use App\ThirdParty\ACF\Blocks\BlockShopHero;
use App\ThirdParty\ACF\Blocks\BlockSliderQuote;
use App\ThirdParty\ACF\Blocks\BlockSplitContent;
use App\ThirdParty\ACF\Blocks\BlockSplitIcon;
use App\ThirdParty\ACF\Blocks\BlockWelcomeOffer;

final class UnusedFields
{
    /** @var list<string> */
    private const array ANCHOR = ['layout_tab', 'layout'];

    /** @var array<class-string<BaseBlock>, array<string, list<StorefrontPage>>> */
    private const array ONLY_ON = [
        BlockShopHero::class => [MenuPhotos::FIELD => [StorefrontPage::Menu]],
        BlockSplitContent::class => [HomeFact::FIELD => [StorefrontPage::Home], MenuPhotos::FIELD => [StorefrontPage::Menu]],
        BlockSplitIcon::class => ['icons_' . PageItem::PHOTO => [StorefrontPage::Store]],
        BlockAccordion::class => [PageQuestions::PHOTO => [StorefrontPage::Contact, StorefrontPage::Catering]],
        BlockProductSelection::class => ['settings_tab' => [StorefrontPage::Home], DishOpening::FIELD => [StorefrontPage::Home]],
        BlockForm::class => [
            CateringTimes::FIRST => [StorefrontPage::Catering],
            CateringTimes::LAST => [StorefrontPage::Catering],
            BlockForm::AMOUNTS_TAB . '_tab' => [StorefrontPage::Catering],
            CateringAmounts::TITLE => [StorefrontPage::Catering],
            CateringAmounts::DISHES => [StorefrontPage::Catering],
            CateringAmounts::ARTICLE => [StorefrontPage::Catering],
        ],
    ];

    /**
     * @return list<string>
     */
    public static function keysOn(?StorefrontPage $page): array
    {
        $keys = [];
        foreach (self::ONLY_ON as $block => $fields) {
            foreach ($fields as $path => $pages) {
                if (!in_array($page, $pages, true)) {
                    $keys[] = $block::fieldKey($path);
                }
            }
        }
        foreach ([...self::on($page), ...self::withoutAnchorOn($page)] as [$block, $paths]) {
            foreach ($paths as $path) {
                $keys[] = $block::fieldKey($path);
            }
        }

        return $keys;
    }

    /**
     * @return list<string>
     */
    public static function keysOfShopPart(): array
    {
        return array_map(BlockSplitContent::fieldKey(...), ['title', 'button']);
    }

    /**
     * @return list<array{class-string<BaseBlock>, list<string>}>
     */
    private static function on(?StorefrontPage $page): array
    {
        return match ($page) {
            StorefrontPage::Home => [
                [BlockShopHero::class, ['eyebrow', 'description', 'buttons']],
                [BlockProductSelection::class, ['title', 'description', 'button_type']],
                [BlockSplitIcon::class, ['icons_icon', 'icons_button']],
                [BlockSplitContent::class, ['button_type']],
                [BlockLatestArticles::class, ['description', 'button', 'settings_tab', BlockLatestArticles::FIELD_COUNT]],
                [BlockCounter::class, ['items_prefix', 'items_suffix']],
                [BlockSliderQuote::class, ['title', 'button']],
            ],
            StorefrontPage::Catering => [
                [BlockShopHero::class, ['eyebrow', 'buttons_button_type']],
                [BlockSplitIcon::class, ['icons_button_type']],
                [BlockAccordion::class, ['button_type']],
                [BlockSliderQuote::class, ['button_type']],
            ],
            StorefrontPage::Contact => [
                [BlockShopHero::class, ['eyebrow', 'buttons_button_type']],
                [BlockCompanyDetails::class, ['description', 'button_type']],
                [BlockGoogleMap::class, ['show_contact', 'show_address', 'show_phone', 'show_email']],
                [BlockAccordion::class, ['button_type']],
            ],
            StorefrontPage::About => [
                [BlockShopHero::class, ['eyebrow']],
                [BlockSplitIcon::class, ['icons_button_type']],
                [BlockSliderQuote::class, ['button_type']],
                [BlockAccordion::class, ['button_type']],
            ],
            StorefrontPage::Store => [
                [BlockShopHero::class, ['eyebrow']],
                [BlockSplitIcon::class, ['icons_button_type']],
            ],
            StorefrontPage::Menu => [
                [BlockShopHero::class, ['eyebrow', 'buttons']],
                [BlockSplitContent::class, ['image', 'button_type']],
                [BlockSplitIcon::class, ['icons_button_type']],
            ],
            StorefrontPage::Welcome => [
                [BlockShopHero::class, ['eyebrow', 'buttons']],
                [BlockProductSelection::class, ['button_type']],
            ],
            StorefrontPage::KnowledgeBase => [
                [BlockShopHero::class, ['eyebrow', 'buttons_button_type']],
            ],
            StorefrontPage::Catalogue => [
                [BlockSplitIcon::class, ['icons_button_type']],
            ],
            default => [],
        };
    }

    /**
     * @return list<array{class-string<BaseBlock>, list<string>}>
     */
    private static function withoutAnchorOn(?StorefrontPage $page): array
    {
        $blocks = match ($page) {
            StorefrontPage::Home => [
                BlockShopHero::class, BlockProductSelection::class, BlockImageGrid::class, BlockSplitIcon::class, BlockSplitContent::class,
                BlockLatestArticles::class, BlockCounter::class, BlockSliderQuote::class,
            ],
            StorefrontPage::Catering => [BlockShopHero::class, BlockSplitIcon::class, BlockAccordion::class, BlockSliderQuote::class],
            StorefrontPage::Contact => [BlockShopHero::class, BlockCompanyDetails::class, BlockAccordion::class],
            StorefrontPage::About => [BlockShopHero::class, BlockSplitIcon::class, BlockPhotoGallery::class, BlockSliderQuote::class, BlockAccordion::class],
            StorefrontPage::Store => [BlockShopHero::class, BlockSplitIcon::class, BlockPhotoGallery::class],
            StorefrontPage::Menu => [BlockShopHero::class, BlockSplitContent::class, BlockSplitIcon::class],
            StorefrontPage::Welcome => [BlockShopHero::class, BlockWelcomeOffer::class, BlockProductSelection::class, BlockOrderingFacts::class],
            StorefrontPage::KnowledgeBase => [BlockShopHero::class, BlockKnowledgeBase::class],
            StorefrontPage::Catalogue => [BlockHeroHeaderCompact::class, BlockProductOverview::class, BlockSplitIcon::class],
            default => [],
        };

        return array_map(static fn (string $block): array => [$block, self::ANCHOR], $blocks);
    }
}
