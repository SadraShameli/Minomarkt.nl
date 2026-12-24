<?php

declare(strict_types=1);

namespace App\Missing;

use App\Helpers\HeaderBarLink;
use App\Helpers\NavigationOverview;
use App\Helpers\NavigationPanelContext;
use App\ThirdParty\ACF\Base\BaseMenu;
use Timber\MenuItem;

final class MissingContext
{
    private const string MENU = 'desktop';

    private const int CATEGORY_LIMIT = 6;

    /**
     * @return array{dishes: list<MissingDish>, categories: MissingCategories|null}
     */
    public static function build(): array
    {
        return [
            'dishes' => MissingDish::cases(),
            'categories' => self::categories(),
        ];
    }

    private static function categories(): ?MissingCategories
    {
        $item = self::shopItem();
        if ($item === null) {
            return null;
        }

        $links = array_filter(
            array_map(HeaderBarLink::fromCard(...), NavigationPanelContext::build($item)['cards']),
            static fn (HeaderBarLink $link): bool => $link->photo !== null,
        );
        $links = array_slice(array_values($links), 0, self::CATEGORY_LIMIT);
        if ($links === []) {
            return null;
        }

        return new MissingCategories(
            title: (string) $item->title(),
            url: (string) $item->link(),
            overviewLabel: NavigationOverview::label($item),
            links: $links,
        );
    }

    private static function shopItem(): ?MenuItem
    {
        $shopId = wc_get_page_id('shop');
        foreach ((BaseMenu::getMenus()[self::MENU] ?? null)?->get_items() ?? [] as $item) {
            if ($item instanceof MenuItem && (int) $item->object_id === $shopId) {
                return $item;
            }
        }

        return null;
    }
}
