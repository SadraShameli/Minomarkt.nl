<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\ThirdParty\ACF\Menu\MenuFooter1;
use App\ThirdParty\Bundle\BundleHub;
use RuntimeException;

final readonly class FooterMenuStep implements ContentUpgradeStep
{
    public function name(): string
    {
        return 'footer-menu';
    }

    public function pending(): array
    {
        return self::isLinked() ? [] : [__('Footer: de link "Pakketten" toevoegen na "Eten bestellen".', 'minomarkt')];
    }

    public function run(): void
    {
        $menuId = self::menuId();
        $position = 1;
        foreach (self::items() as $item) {
            wp_update_post(['ID' => $item->ID, 'menu_order' => $position]);
            $position += $position === 1 ? 2 : 1;
        }

        $added = wp_update_nav_menu_item($menuId, 0, [
            'menu-item-object' => PostType::Bundle->value,
            'menu-item-position' => 2,
            'menu-item-status' => PostStatus::Publish->value,
            'menu-item-title' => __('Pakketten', 'minomarkt'),
            'menu-item-type' => 'post_type_archive',
        ]);
        if (is_wp_error($added)) {
            throw new RuntimeException(sprintf('The link in the footer was not saved: %s', $added->get_error_message()));
        }
    }

    private static function isLinked(): bool
    {
        $path = wp_parse_url(BundleHub::url(), PHP_URL_PATH);

        return array_any(self::items(), static fn (\WP_Post $item): bool => wp_parse_url((string) ($item->url ?? ''), PHP_URL_PATH) === $path);
    }

    /**
     * @return list<\WP_Post>
     */
    private static function items(): array
    {
        $items = wp_get_nav_menu_items(self::menuId());

        return is_array($items) ? array_values(array_filter($items, static fn (mixed $item): bool => $item instanceof \WP_Post)) : [];
    }

    private static function menuId(): int
    {
        return get_nav_menu_locations()[MenuFooter1::$menuSlug] ?? throw new RuntimeException('The footer has no menu.');
    }
}
