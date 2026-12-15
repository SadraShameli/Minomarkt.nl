<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Product\Product;
use App\Core\Cache\EdgeCacheTag;
use App\Product\ProductLabel;
use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleItem;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;

final class BundleContext
{
    /**
     * @return array{
     *     id: int,
     *     title: string,
     *     subtitle: string,
     *     description: string,
     *     badge: string,
     *     imageId: ?int,
     *     permalink: string,
     *     itemCount: int,
     *     requiresConfiguration: bool,
     *     priceHtml: string,
     *     analytics: array{item_id: string, item_name: string, price: float, quantity: int},
     *     baseTotalHtml: string,
     *     savingsHtml: string,
     *     hasSavings: bool,
     *     items: array<int, array{
     *         productId: int,
     *         name: string,
     *         description: string,
     *         labels: list<ProductLabel>,
     *         imageId: ?int,
     *         permalink: string,
     *         quantity: int,
     *         unitPriceHtml: string,
     *         lineHtml: string,
     *         needsOptions: bool,
     *         inStock: bool
     *     }>
     * }
     */
    public static function build(Bundle $bundle): array
    {
        EdgeCacheTag::Bundles->tag();
        $baseTotal = $bundle->baseTotal();
        $bundlePrice = $bundle->bundlePrice();
        $savings = $bundle->savings();

        return [
            'id' => $bundle->id,
            'title' => $bundle->title,
            'subtitle' => $bundle->subtitle,
            'description' => $bundle->description,
            'badge' => $bundle->badge,
            'imageId' => $bundle->imageId,
            'permalink' => (string) get_permalink($bundle->id),
            'itemCount' => count($bundle->items),
            'requiresConfiguration' => $bundle->requiresConfiguration(),
            'priceHtml' => (string) wc_price($bundlePrice),
            'analytics' => Ga4Item::fromBundle($bundle)->toArray(),
            'baseTotalHtml' => (string) wc_price($baseTotal),
            'savingsHtml' => (string) wc_price($savings),
            'hasSavings' => $savings > 0,
            'items' => self::buildItems($bundle),
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    public static function featured(): array
    {
        return array_map(
            static fn (Bundle $bundle): array => self::build($bundle),
            Bundle::featured(),
        );
    }

    /**
     * @return array{
     *     id: int,
     *     title: string,
     *     items: array<int, array{
     *         index: int,
     *         productId: int,
     *         name: string,
     *         quantity: int,
     *         basePrice: float,
     *         scope: string,
     *         groups: array<int, array<string, mixed>>
     *     }>
     * }
     */
    public static function configure(Bundle $bundle): array
    {
        $registry = ProductOptions::registry();
        $items = [];

        foreach ($bundle->itemsNeedingOptions() as $index => $item) {
            $product = wc_get_product($item->productId);
            if (!$product instanceof \WC_Product) {
                continue;
            }

            $groups = array_map(
                static fn ($group): array => $group->toArray(),
                $registry->getForProduct($item->productId),
            );

            $items[] = [
                'index' => $index,
                'productId' => $item->productId,
                'name' => $product->get_name(),
                'quantity' => $item->quantity,
                'basePrice' => (float) $product->get_price(),
                'scope' => 'bundle-' . $index,
                'groups' => $groups,
            ];
        }

        return [
            'id' => $bundle->id,
            'title' => $bundle->title,
            'items' => $items,
        ];
    }

    /**
     * @return array<int, array{
     *     productId: int,
     *     name: string,
     *     description: string,
     *     labels: list<ProductLabel>,
     *     imageId: ?int,
     *     permalink: string,
     *     quantity: int,
     *     unitPriceHtml: string,
     *     lineHtml: string,
     *     needsOptions: bool,
     *     inStock: bool
     * }>
     */
    private static function buildItems(Bundle $bundle): array
    {
        $needingOptions = $bundle->itemsNeedingOptions();
        $items = [];
        foreach ($bundle->items as $index => $item) {
            $product = wc_get_product($item->productId);
            if (!$product instanceof \WC_Product) {
                continue;
            }

            $imageId = (int) $product->get_image_id();
            $unitPrice = (float) $product->get_price();

            $items[] = [
                'productId' => $item->productId,
                'name' => $product->get_name(),
                'description' => Product::from($product)->blurb(),
                'labels' => ProductLabel::forProduct($item->productId),
                'imageId' => $imageId !== 0 ? $imageId : null,
                'permalink' => (string) get_permalink($item->productId),
                'quantity' => $item->quantity,
                'unitPriceHtml' => (string) wc_price($unitPrice),
                'lineHtml' => (string) wc_price($unitPrice * $item->quantity),
                'needsOptions' => isset($needingOptions[$index]),
                'inStock' => $product->is_in_stock(),
            ];
        }

        return $items;
    }
}
