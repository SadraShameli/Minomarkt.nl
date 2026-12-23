<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheTag;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleItem;

final readonly class BundleView
{
    /**
     * @param list<BundleItemView> $items
     */
    private function __construct(
        public int $id,
        public string $title,
        public string $subtitle,
        public string $description,
        public string $badge,
        public ?int $imageId,
        public string $permalink,
        public int $itemCount,
        public bool $requiresConfiguration,
        public bool $isAvailable,
        public string $priceHtml,
        public string $baseTotalHtml,
        public string $savingsHtml,
        public bool $hasSavings,
        public array $items,
    ) {
    }

    public static function of(Bundle $bundle): self
    {
        EdgeCacheTag::Bundles->tag();
        $baseTotal = $bundle->baseTotal();
        $savings = $bundle->savingsOn($baseTotal);
        $needingOptions = $bundle->itemsNeedingOptions();

        return new self(
            id: $bundle->id,
            title: $bundle->title,
            subtitle: $bundle->subtitle,
            description: $bundle->description,
            badge: $bundle->badge,
            imageId: $bundle->imageId,
            permalink: (string) get_permalink($bundle->id),
            itemCount: count($bundle->items),
            requiresConfiguration: $needingOptions !== [],
            isAvailable: $bundle->isAvailable(),
            priceHtml: (string) wc_price($bundle->priceOn($baseTotal)),
            baseTotalHtml: (string) wc_price($baseTotal),
            savingsHtml: (string) wc_price($savings),
            hasSavings: $savings > 0,
            items: self::items($bundle, $needingOptions),
        );
    }

    /**
     * @param array<int, BundleItem> $needingOptions
     * @return list<BundleItemView>
     */
    private static function items(Bundle $bundle, array $needingOptions): array
    {
        $items = [];
        foreach ($bundle->items as $index => $item) {
            $view = BundleItemView::of($item, isset($needingOptions[$index]));
            if ($view !== null) {
                $items[] = $view;
            }
        }

        return $items;
    }
}
