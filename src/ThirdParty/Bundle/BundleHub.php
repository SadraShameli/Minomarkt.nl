<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Helpers\Button;
use App\Helpers\ButtonType;
use App\ServiceArea\ShopFacts;
use App\ThirdParty\ACF\PostTypes\PostTypeBundle;

final class BundleHub
{
    public static function url(): string
    {
        $url = get_post_type_archive_link(PostTypeBundle::$postTypeName);

        return is_string($url) ? $url : '';
    }

    public static function isCurrent(): bool
    {
        return is_post_type_archive(PostTypeBundle::$postTypeName);
    }

    public static function heading(): string
    {
        return __('Pakketten', 'minomarkt');
    }

    public static function documentTitle(): string
    {
        return __('Pakketten en maaltijddeals', 'minomarkt');
    }

    public static function intro(): string
    {
        return sprintf(
            __('Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in %s.', 'minomarkt'),
            ShopFacts::locality(),
        );
    }

    public static function metaDescription(): string
    {
        return sprintf(
            __('Maaltijddeals en pakketten bij %1$s: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in %2$s.', 'minomarkt'),
            ShopFacts::name(),
            ShopFacts::locality(),
        );
    }

    /**
     * @return array{link: array{title: string, url: string, target: string}, type: string, icon_after: string}|null
     */
    public static function button(): ?array
    {
        $url = self::url();
        if ($url === '' || self::isCurrent()) {
            return null;
        }

        return (new Button(__('Bekijk alle pakketten', 'minomarkt'), $url, ButtonType::Link))->toContext();
    }
}
