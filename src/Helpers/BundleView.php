<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheTag;
use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Bundle\Bundle;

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
        public Ga4Item $analytics,
        public string $baseTotalHtml,
        public string $savingsHtml,
        public bool $hasSavings,
        public array $items,
    ) {
    }

    public static function of(Bundle $bundle): self
    {
        EdgeCacheTag::Bundles->tag();
        $savings = $bundle->savings();

        return new self(
            id: $bundle->id,
            title: $bundle->title,
            subtitle: $bundle->subtitle,
            description: $bundle->description,
            badge: $bundle->badge,
            imageId: $bundle->imageId,
            permalink: (string) get_permalink($bundle->id),
            itemCount: count($bundle->items),
            requiresConfiguration: $bundle->requiresConfiguration(),
            isAvailable: $bundle->isAvailable(),
            priceHtml: (string) wc_price($bundle->bundlePrice()),
            analytics: Ga4Item::fromBundle($bundle),
            baseTotalHtml: (string) wc_price($bundle->baseTotal()),
            savingsHtml: (string) wc_price($savings),
            hasSavings: $savings > 0,
            items: self::items($bundle),
        );
    }

    /**
     * @return list<BundleItemView>
     */
    private static function items(Bundle $bundle): array
    {
        $needingOptions = $bundle->itemsNeedingOptions();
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
