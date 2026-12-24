<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheTag;
use App\ThirdParty\ACF\Blocks\MenuBook\MenuSectionIndex;
use App\ThirdParty\Bundle\Bundle;
use Timber\MenuItem;

final class NavigationPanelContext
{
    public const string FOOTER_FIELD = 'navigation_footer_link';

    public const string BUNDLES_FIELD = 'navigation_bundles';

    public const string MENU_SECTIONS_FIELD = 'navigation_menu_sections';

    private const int COMPACT_CARD_LIMIT = 4;

    /**
     * @return array{cards: list<NavigationCard>, added: list<NavigationCard>, links: list<MenuItem>, compact: bool, dense: bool, open: bool}
     */
    public static function build(MenuItem $item): array
    {
        $cards = [];
        $added = [];
        $links = [];
        $children = $item->children();
        foreach (is_array($children) ? $children : [] as $child) {
            if (!$child instanceof MenuItem) {
                continue;
            }
            if (get_field(self::FOOTER_FIELD, $child->ID) === true) {
                $links[] = $child;
            } else {
                $cards[] = NavigationCard::fromMenuItem($child);
            }
        }

        if (get_field(self::BUNDLES_FIELD, $item->ID) === true) {
            EdgeCacheTag::BundleNavigation->tag();
            foreach (Bundle::published() as $bundle) {
                $cards[] = NavigationCard::fromBundle($bundle);
            }
        }

        if ((int) $item->object_id === wc_get_page_id('shop')) {
            $urls = [...array_map(static fn (NavigationCard $card): string => $card->link, $cards), ...array_map(static fn (MenuItem $link): string => (string) $link->link(), $links)];
            $added = NavigationCategories::missingFrom($urls);
            $cards = [...$cards, ...$added];
        }

        $dense = get_field(self::MENU_SECTIONS_FIELD, $item->ID) === true;
        if ($dense) {
            EdgeCacheTag::MenuNavigation->tag();
            $pageUrl = (string) $item->link();
            foreach (MenuSectionIndex::forPage((int) $item->object_id) as $section) {
                $cards[] = NavigationCard::fromMenuSection($section, $pageUrl);
            }
        }

        return [
            'cards' => $cards,
            'added' => $added,
            'links' => $links,
            'compact' => !$dense && count($cards) <= self::COMPACT_CARD_LIMIT,
            'dense' => $dense,
            'open' => $cards !== [] || $links !== [],
        ];
    }
}
