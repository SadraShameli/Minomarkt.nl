<?php

declare(strict_types=1);

namespace App\Core\Cache;

enum EdgeCacheTag: string
{
    case MenuBook = 'mino_menu_book';
    case Bundles = 'mino_bundles';
    case ProductCatalogue = 'mino_product_catalogue';
    case MenuNavigation = 'mino_menu_navigation';
    case BundleNavigation = 'mino_bundle_navigation';

    case BuyForms = 'mino_buy_forms';

    case OpeningHours = 'mino_opening_hours';

    private const BUY_FORM_TTL_MINUTES = 30;

    public static function tagBuyForm(?int $deadline = null): int
    {
        self::BuyForms->tag();
        $now = time();
        $expiresAt = min($now + self::BUY_FORM_TTL_MINUTES * MINUTE_IN_SECONDS, $deadline ?? PHP_INT_MAX);
        $session = WC()->session;
        if (is_user_logged_in() || ($session !== null && (!$session instanceof \WC_Session_Handler || $session->has_session()))) {
            nocache_headers();
            do_action('litespeed_control_set_nocache', 'mino personalized buy form');
        } else {
            EdgeCacheLifetime::endBy($expiresAt, 'mino buy form freshness');
        }

        return $expiresAt;
    }

    public static function purgeProductOptions(): void
    {
        self::MenuBook->purge();
        self::BuyForms->purge();
        self::ProductCatalogue->purge();
        self::Bundles->purge();
    }

    public function tag(): void
    {
        do_action('litespeed_tag_add', $this->value);
    }

    public function purge(): void
    {
        if ($this === self::MenuBook) {
            StampedCache::expire(CacheGroup::MenuHtml);
        }
        if ($this === self::ProductCatalogue || $this === self::Bundles) {
            StampedCache::expire(CacheGroup::SearchField);
        }

        do_action('litespeed_purge', $this->value);
    }
}
