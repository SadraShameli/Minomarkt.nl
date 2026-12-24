<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Core\Config\OptionsRepository;
use App\Shop\ShopFacts;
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

    public static function documentTitle(): string
    {
        return OptionsRepository::instance()->bundleHub()->title() ?: self::usualTitle();
    }

    public static function intro(): string
    {
        return OptionsRepository::instance()->bundleHub()->intro() ?? self::usualIntro();
    }

    public static function metaDescription(): string
    {
        return OptionsRepository::instance()->bundleHub()->description() ?: self::usualDescription();
    }

    public static function usualTitle(): string
    {
        return __('Pakketten en maaltijddeals', 'minomarkt');
    }

    public static function usualIntro(): string
    {
        return sprintf(
            __('Pizza, döner, kapsalon, snacks en drinken samen in één voordelige bestelling, van een maaltijd voor jezelf tot een pakket voor het hele gezin. Stel je pakket samen en haal het warm op in %s.', 'minomarkt'),
            ShopFacts::locality(),
        );
    }

    public static function usualDescription(): string
    {
        return sprintf(
            __('Maaltijddeals en pakketten bij %1$s: pizza, döner, kapsalon en snacks voordelig samen bestellen en warm afhalen in %2$s.', 'minomarkt'),
            ShopFacts::name(),
            ShopFacts::locality(),
        );
    }
}
