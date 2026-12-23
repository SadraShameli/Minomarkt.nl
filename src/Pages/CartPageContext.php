<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Config\OptionsRepository;
use App\Core\Feedback\SessionNotices;
use App\Core\WooContext;
use App\Helpers\BundleCard;
use App\Helpers\CartContext;
use App\Helpers\DishTile;
use App\Helpers\PreorderView;
use App\Helpers\ProductSelection;
use App\Helpers\ToastSource;
use App\Homepage\Favourites;
use App\ThirdParty\ACF\Blocks\BlockBundle;
use App\ThirdParty\ACF\Blocks\BlockCart;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Pickup\PreorderCart;

final class CartPageContext
{
    private const int MOST_PACKAGES = 6;

    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $cart = $blocks->first(BlockCart::$blockName);
        $packages = $blocks->first(BlockBundle::$blockName);

        return [
            'body' => self::body($cart),
            'favourites' => Favourites::tiles(),
            'crossSells' => $cart === null || $cart->isOn('show_cross_sells') ? self::crossSells() : [],
            'dishesOverview' => new PageLink(__('Bekijk alle gerechten', 'minomarkt'), BlockCart::resolveContinueShoppingUrl()),
            'packages' => $packages !== null ? self::packages($packages) : null,
            'rest' => $blocks->except($cart, $packages),
        ];
    }

    /**
     * @return list<DishTile>
     */
    private static function crossSells(): array
    {
        return DishTile::listOf(ProductSelection::build(WooContext::cart()?->get_cross_sells() ?? []));
    }

    /**
     * @return array<string, mixed>
     */
    public static function currentBody(bool $isPreview = false): array
    {
        $page = get_post((int) wc_get_page_id('cart'));

        return self::body($page instanceof \WP_Post ? PageBlocks::of($page)->first(BlockCart::$blockName) : null, $isPreview);
    }

    /**
     * @return array<string, mixed>
     */
    private static function body(?PageBlock $block, bool $isPreview = false): array
    {
        if (!$isPreview) {
            self::checkCart();
        }
        $title = $block?->text('heading') ?? '';

        return [
            'title' => $title !== '' ? $title : __('Winkelmandje', 'minomarkt'),
            'intro' => $block?->text('intro') ?? '',
            'cart' => CartContext::build(),
            'preorder' => self::preorder(),
            'badges' => $block === null || $block->isOn('show_trust_badges') ? self::badges() : [],
            'shopUrl' => BlockCart::resolveContinueShoppingUrl(),
            'checkoutUrl' => wc_get_checkout_url(),
        ];
    }

    private static function checkCart(): void
    {
        if (WooContext::cart()?->is_empty() === false) {
            SessionNotices::from(ToastSource::Cart, static function (): void {
                do_action('woocommerce_check_cart_items');
            });
        }
    }

    /**
     * @return array{pickupLabel: string, orderUntilLabel: string, isOpen: bool, isSoldOut: bool}|null
     */
    private static function preorder(): ?array
    {
        $preorder = PreorderCart::current()->preorder();

        return $preorder !== null ? PreorderView::of($preorder)->toArray() : null;
    }

    /**
     * @return array<array-key, mixed>
     */
    private static function badges(): array
    {
        $trust = OptionsRepository::instance()->raw()['trust'] ?? null;
        $badges = is_array($trust) ? $trust['badges'] ?? null : null;

        return is_array($badges) ? $badges : [];
    }

    /**
     * @return array{title: string, cards: list<BundleCard>, overview: PageLink}
     */
    private static function packages(PageBlock $block): array
    {
        $chosen = array_map(intval(...), array_filter($block->values('selected_bundles'), is_numeric(...)));
        $packages = $chosen !== [] ? array_values(array_filter(array_map(Bundle::find(...), $chosen))) : Bundle::published();
        $title = $block->text('title');

        return [
            'title' => $title !== '' ? $title : __('Bekijk onze pakketten', 'minomarkt'),
            'cards' => BundleCard::inRow(array_slice($packages, 0, self::MOST_PACKAGES)),
            'overview' => new PageLink(__('Bekijk alle pakketten', 'minomarkt'), BundleHub::url()),
        ];
    }
}
