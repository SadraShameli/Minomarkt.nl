<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Core\Config\OptionsRepository;
use App\Helpers\HtmlText;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ResolvedOptionGroup;

final readonly class BundleWindow
{
    public function __construct(private Bundle $bundle)
    {
    }

    /**
     * @return array{id: int, title: string, imageId: ?int, price: float, maxPackages: int, items: list<BundleWindowItem>, rest: list<BundleWindowItem>}
     */
    public function context(): array
    {
        $needingOptions = $this->bundle->itemsNeedingOptions();

        return [
            'id' => $this->bundle->id,
            'title' => $this->bundle->title,
            'imageId' => $this->bundle->squareImageId(),
            'price' => $this->bundle->bundlePrice(),
            'maxPackages' => $this->maxPackages(),
            'items' => $this->windowItems($needingOptions),
            'rest' => $this->windowItems(array_diff_key($this->bundle->items, $needingOptions)),
        ];
    }

    private function maxPackages(): int
    {
        $perProduct = [];
        foreach ($this->bundle->items as $item) {
            $perProduct[$item->productId] = ($perProduct[$item->productId] ?? 0) + $item->quantity;
        }
        if ($perProduct === []) {
            return 1;
        }

        $limits = OptionsRepository::instance()->pickup();

        return max(1, min(
            intdiv($limits->maxItemsPerProduct(), max($perProduct)),
            intdiv($limits->maxTotalItems(), array_sum($perProduct)),
        ));
    }

    /**
     * @param array<int, BundleItem> $items
     * @return list<BundleWindowItem>
     */
    private function windowItems(array $items): array
    {
        $windowItems = [];
        foreach ($items as $index => $item) {
            $product = wc_get_product($item->productId);
            if (!$product instanceof \WC_Product) {
                continue;
            }

            $imageId = (int) $product->get_image_id();
            $windowItems[] = new BundleWindowItem(
                index: $index,
                productId: $item->productId,
                name: HtmlText::plain($product->get_name()),
                quantity: $item->quantity,
                imageId: $imageId > 0 ? $imageId : null,
                groups: array_values(array_map(
                    static fn (ResolvedOptionGroup $group): array => $group->toArray(),
                    ProductOptions::registry()->getForProduct($item->productId),
                )),
            );
        }

        return $windowItems;
    }
}
