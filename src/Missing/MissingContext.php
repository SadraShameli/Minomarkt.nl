<?php

declare(strict_types=1);

namespace App\Missing;

use App\Helpers\HtmlText;
use App\Helpers\NavigationOverview;
use App\Pages\SearchCategory;
use App\Search\SearchPrices;
use App\ThirdParty\ACF\Base\BaseMenu;
use Timber\MenuItem;

final class MissingContext
{
    private const string MENU = 'desktop';

    /**
     * @return array{dishes: list<MissingDish>, categories: MissingCategories|null, prices: array<int, string>}
     */
    public static function build(): array
    {
        return [
            'dishes' => MissingDish::cases(),
            'categories' => self::categories(),
            'prices' => SearchPrices::current(),
        ];
    }

    private static function categories(): ?MissingCategories
    {
        $item = self::shopItem();
        if ($item === null) {
            return null;
        }

        $cards = SearchCategory::all();
        if ($cards === []) {
            return null;
        }

        return new MissingCategories(
            title: HtmlText::plain((string) $item->title()),
            url: (string) $item->link(),
            overviewLabel: NavigationOverview::label($item),
            cards: $cards,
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
