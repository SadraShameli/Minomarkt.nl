<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Addresses\SitePage;
use App\Shop\ShopFacts;

enum OrderChoicePlacement: string
{
    case Home = 'home';
    case Menu = 'menu';
    case Catalogue = 'catalogue';
    case OrderBar = 'order_bar';

    public const string DISHES_ANCHOR = 'mino-dishes';

    public static function current(): ?self
    {
        if (did_action('wp') === 0) {
            return null;
        }

        if (is_front_page()) {
            return self::Home;
        }

        if (SitePage::Menu->isCurrent()) {
            return self::Menu;
        }

        if ((function_exists('is_shop') && is_shop()) || ProductArchiveContext::term() !== null) {
            return self::Catalogue;
        }

        return null;
    }

    public function pickupUrl(): string
    {
        return match ($this) {
            self::Catalogue => '#' . self::DISHES_ANCHOR,
            self::Home, self::Menu, self::OrderBar => ShopFacts::shopUrl(),
        };
    }
}
