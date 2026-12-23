<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Content\PostStatus;
use App\Homepage\Favourites;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\Base\BaseMenu;
use App\ThirdParty\Bundle\Bundle;
use Timber\MenuItem;

final class HeaderBarContext
{
    private const string MENU = 'desktop';

    private const string CONTACT_PATH = 'contact';

    /**
     * @return array{sections: list<HeaderBarSection>, address: string, hours: string, contactUrl: string, favourites: list<int>, prices: array<int, string>}
     */
    public static function build(): array
    {
        return [
            'sections' => self::sections(),
            'address' => sprintf(__('%1$s in %2$s', 'minomarkt'), ShopFacts::street(), ShopFacts::city()),
            'hours' => self::hours(),
            'contactUrl' => self::contactUrl(),
            'favourites' => Favourites::productIds(),
            'prices' => self::prices(),
        ];
    }

    /**
     * @return list<HeaderBarSection>
     */
    private static function sections(): array
    {
        $sections = [];
        $items = (BaseMenu::getMenus()[self::MENU] ?? null)?->get_items() ?? [];
        foreach ($items as $item) {
            if (!$item instanceof MenuItem) {
                continue;
            }

            $panel = NavigationPanelContext::build($item);
            $links = array_map(HeaderBarLink::fromCard(...), $panel['cards']);
            foreach ($panel['links'] as $link) {
                $links[] = HeaderBarLink::fromCard(NavigationCard::fromMenuItem($link));
            }

            $sections[] = new HeaderBarSection(
                id: 'mino-header-bar-' . $item->ID,
                title: (string) $item->title(),
                url: (string) $item->link(),
                overviewLabel: NavigationOverview::label($item),
                layout: self::layout($item),
                links: $links,
            );
        }

        return $sections;
    }

    private static function layout(MenuItem $item): HeaderBarLayout
    {
        return match (true) {
            get_field(NavigationPanelContext::MENU_SECTIONS_FIELD, $item->ID) === true => HeaderBarLayout::Menu,
            get_field(NavigationPanelContext::BUNDLES_FIELD, $item->ID) === true => HeaderBarLayout::Bundles,
            (int) $item->object_id === wc_get_page_id('shop') => HeaderBarLayout::Dishes,
            default => HeaderBarLayout::Shop,
        };
    }

    public static function contactUrl(): string
    {
        $page = get_page_by_path(self::CONTACT_PATH);

        return $page instanceof \WP_Post ? (string) get_permalink($page) : '';
    }

    private static function hours(): string
    {
        $daily = OpeningHours::dailyPickup();
        if ($daily !== null) {
            return sprintf(__('Elke dag eten afhalen van %1$s tot %2$s', 'minomarkt'), $daily->open, $daily->close);
        }

        $summary = OpeningHours::pickupSummary();

        return $summary !== '' ? sprintf(__('Eten afhalen %s', 'minomarkt'), $summary) : '';
    }

    /**
     * @return array<int, string>
     */
    private static function prices(): array
    {
        EdgeCacheTag::ProductCatalogue->tag();
        EdgeCacheTag::Bundles->tag();
        $products = wc_get_products(['limit' => -1, 'status' => PostStatus::Publish->value, 'visibility' => 'search']);
        $prices = [];
        foreach (is_array($products) ? $products : [] as $product) {
            $prices[$product->get_id()] = HtmlText::plain($product->get_price_html());
        }
        foreach (Bundle::published() as $bundle) {
            $prices[$bundle->id] = HtmlText::plain((string) wc_price($bundle->bundlePrice()));
        }

        return $prices;
    }
}
