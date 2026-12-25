<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Cache\EdgeCacheTag;
use App\Core\Config\OptionsRepository;
use App\Helpers\BundleCard;
use App\Helpers\DishTile;
use App\Helpers\PreorderView;
use App\Helpers\ProductReviewsContext;
use App\Helpers\RelatedProducts;
use App\Listing\RowLimit;
use App\Shop\ShopFacts;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\QuickViewProduct;

final class ProductPageContext
{
    private const int MOST_AT_ONCE = 99;

    private const string USAGE_FIELD = 'how_to_use';

    /**
     * @return array<string, mixed>
     */
    public static function build(\WC_Product $product): array
    {
        $productId = $product->get_id();
        $window = new QuickViewProduct($product);
        $action = DishAction::for($product, ProductOptions::registry()->getForProduct($productId) !== []);
        $preorder = PreorderView::forProduct($product);
        $most = $product->get_max_purchase_quantity();
        $priceNote = $product->get_price_suffix();

        return [
            'product' => $product,
            'opening' => DishOpening::of($product, $window),
            'action' => $action,
            'priceHtml' => $priceNote === '' ? $product->get_price_html() : str_replace($priceNote, '', $product->get_price_html()),
            'isPricedFrom' => ProductOptions::prices()->dependsOnChoice($product),
            'priceNote' => $priceNote,
            'cost' => $action === DishAction::Direct ? DishCost::of($product) : null,
            'mostAtOnce' => $most > 0 ? min($most, self::MOST_AT_ONCE) : self::MOST_AT_ONCE,
            'preorder' => $preorder?->toArray(),
            'isUnavailable' => !$product->is_in_stock() || $preorder?->isOpen === false,
            'overview' => new PageLink(__('Bekijk alle gerechten', 'minomarkt'), ShopFacts::shopUrl()),
            'window' => $action === DishAction::Window ? $window->context() : null,
            'windowUntil' => self::freshUntil($product, $window),
            'usage' => trim((string) get_post_meta($productId, self::USAGE_FIELD, true)),
            'sku' => $product->get_sku(),
            'packages' => self::packages($productId),
            'packagesOverview' => new PageLink(__('Bekijk alle pakketten', 'minomarkt'), BundleHub::url()),
            'related' => self::related($productId),
            'reviews' => ProductReviewsContext::build($product),
        ];
    }

    private static function freshUntil(\WC_Product $product, QuickViewProduct $window): ?int
    {
        return $product->get_price_html() !== '' && OptionsRepository::instance()->shopping()->isShoppingEnabled()
            ? EdgeCacheTag::tagBuyForm($window->preorderDeadline())
            : null;
    }

    /**
     * @return list<BundleCard>
     */
    private static function packages(int $productId): array
    {
        $packages = array_slice(array_values(Bundle::containingProduct($productId)), 0, RowLimit::CARDS);

        return BundleCard::inRow($packages);
    }

    /**
     * @return array{title: string, text: string, dishes: list<DishTile>, overview: PageLink}
     */
    private static function related(int $productId): array
    {
        $link = get_field('fallbacks_fallback_related_link', $productId);
        $hasOwnLink = is_array($link) && !empty($link['url']) && !empty($link['title']);

        return [
            'title' => (string) (get_field('fallbacks_fallback_related_title', $productId) ?: __('Gerelateerde producten', 'minomarkt')),
            'text' => (string) get_field('fallbacks_fallback_related_text', $productId),
            'dishes' => array_slice(DishTile::listOf(RelatedProducts::cards($productId)), 0, RowLimit::CARDS),
            'overview' => $hasOwnLink
                ? new PageLink((string) $link['title'], (string) $link['url'], (string) ($link['target'] ?? ''))
                : new PageLink(__('Bekijk alle gerechten', 'minomarkt'), ShopFacts::shopUrl()),
        ];
    }
}
