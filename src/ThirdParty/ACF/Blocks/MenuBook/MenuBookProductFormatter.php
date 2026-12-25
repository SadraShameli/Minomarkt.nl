<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\AddToCartEligibility;
use App\Product\DisplayPrice;
use App\Product\Product;
use App\Product\ProductLabel;
use App\Product\ProductOrder;
use App\ThirdParty\Woo\ProductOptions\CatalogPrice;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ResolvedOptionGroup;

final class MenuBookProductFormatter
{
    public function __construct(private readonly bool $storefront = false)
    {
    }

    /**
     * @param array<int> $productIds
     * @return array<int, array<string, mixed>>
     */
    public function buildProductData(array $productIds, ?int $sizeGroupId = null): array
    {
        $productData = [];

        foreach (ProductOrder::sortIds($productIds) as $productId) {
            $product = get_post($productId);
            if (!$product || $product->post_type !== PostType::Product->value || $product->post_status !== PostStatus::Publish->value) {
                continue;
            }

            $wcProduct = wc_get_product($product->ID);
            if (!$wcProduct instanceof \WC_Product) {
                continue;
            }

            $catalogProduct = Product::from($wcProduct);
            if ($catalogProduct->isPreorder()) {
                continue;
            }

            $allergenTerms = get_the_terms($product->ID, 'allergen');

            $productData[] = [
                'id' => $product->ID,
                'title' => $product->post_title,
                'url' => (string) get_permalink($product->ID),
                'price' => $this->resolvePriceHtml($wcProduct),
                'ingredients' => $catalogProduct->ingredientList(),
                'description' => $catalogProduct->blurb(),
                'allergens' => is_array($allergenTerms) ? implode(', ', wp_list_pluck($allergenTerms, 'name')) : '',
                'labels' => ProductLabel::forProduct($product->ID),
                ...($this->storefront ? [
                    'catalog_product' => $catalogProduct,
                    'slug' => $product->post_name,
                    'sizes' => $this->buildSizes($wcProduct, $sizeGroupId),
                    'extras' => $this->buildExtras($wcProduct, $sizeGroupId),
                ] : [
                    'toppings' => $this->buildToppings($wcProduct),
                    'option_groups' => $this->buildOptionGroups($wcProduct),
                ]),
                'image' => get_post_thumbnail_id($product->ID),
                'size_prices' => $this->buildSizePrices($wcProduct, $sizeGroupId),
                'orderable' => AddToCartEligibility::allows($wcProduct),
                'in_stock' => $wcProduct->is_in_stock(),
            ];
        }

        return $productData;
    }

    /**
     * @param array<int, array<string, mixed>> $productData
     * @return array<int, string>
     */
    public function sizeColumns(array $productData): array
    {
        $sizes = [];

        foreach ($productData as $product) {
            $sizePrices = $product['size_prices'] ?? [];
            if (!is_array($sizePrices)) {
                continue;
            }

            foreach (array_keys($sizePrices) as $size) {
                $sizes[$size] = true;
            }
        }

        return array_map('strval', array_keys($sizes));
    }

    /**
     * @param array<int> $metaGroupIds
     * @return array<int, array{title: string, options: array<int, string>}>
     */
    public function resolveMetaOptions(array $metaGroupIds): array
    {
        $groups = [];

        foreach ($metaGroupIds as $metaGroupId) {
            $rawOptions = get_field('options', $metaGroupId);
            if (!is_array($rawOptions)) {
                continue;
            }

            $title = trim((string) get_field('title', $metaGroupId));
            if ($title === '') {
                $title = trim((string) get_the_title($metaGroupId));
            }

            $labels = [];
            foreach ($rawOptions as $option) {
                $label = trim((string) ($option['label'] ?? ''));
                $available = !isset($option['available']) || (bool) $option['available'];
                if ($label !== '' && $available) {
                    $labels[] = $label;
                }
            }

            if (!empty($labels)) {
                $groups[] = ['title' => $title, 'options' => $labels];
            }
        }

        return $groups;
    }

    private function resolvePriceHtml(\WC_Product $product): string
    {
        if ($product instanceof \WC_Product_Variable) {
            return DisplayPrice::minimumVariation($product)->html();
        }

        return (string) ($product->get_price_html() ?: '');
    }

    /**
     * @return array<string, string>
     */
    private function buildSizePrices(\WC_Product $product, ?int $sizeGroupId): array
    {
        $sizeGroup = $this->resolveBoundGroup($product->get_id(), $sizeGroupId, 'formaat');
        if (!$sizeGroup instanceof ResolvedOptionGroup) {
            return [];
        }

        $sizePrices = [];
        foreach (ProductOptions::prices()->forGroup($product, $sizeGroup) as $price) {
            if ($price->label !== '') {
                $sizePrices[$price->label] ??= $price->display($product)->html();
            }
        }

        return $sizePrices;
    }

    /**
     * @return list<MenuSize>
     */
    private function buildSizes(\WC_Product $product, ?int $sizeGroupId): array
    {
        $sizes = [];
        foreach ($this->resolveBoundGroup($product->get_id(), $sizeGroupId, 'formaat')->options ?? [] as $option) {
            if ($option->available && $option->label !== '') {
                $sizes[] = new MenuSize($option->slug, $option->label, CatalogPrice::base($product)->withOption($option, $option->label)->display($product)->html());
            }
        }

        return $sizes;
    }

    /**
     * @return list<MenuExtra>
     */
    private function buildExtras(\WC_Product $product, ?int $sizeGroupId): array
    {
        $sizeGroup = $this->resolveBoundGroup($product->get_id(), $sizeGroupId, 'formaat');
        $extras = [];
        foreach (ProductOptions::registry()->getForProduct($product->get_id()) as $group) {
            if ($group->isRequired && $group->id !== $sizeGroup?->id) {
                array_push($extras, ...MenuExtra::paidIn($group));
            }
        }

        return $extras;
    }

    private function resolveBoundGroup(int $productId, ?int $groupId, string $fallbackKey): ?ResolvedOptionGroup
    {
        $registry = ProductOptions::registry();
        $bound = $registry->getForProduct($productId);

        if ($groupId !== null && $groupId > 0) {
            foreach ($bound as $group) {
                if ($group->id === $groupId) {
                    return $group;
                }
            }
            $targetLabel = trim((string) get_field('title', $groupId));
            if ($targetLabel === '') {
                $targetLabel = trim((string) get_the_title($groupId));
            }
            if ($targetLabel !== '') {
                foreach ($bound as $group) {
                    if ($group->label === $targetLabel) {
                        return $group;
                    }
                }
            }

            return null;
        }

        return $registry->getByKey($productId, $fallbackKey);
    }

    /**
     * @return list<array{label: string, options: list<array{label: string, price: string, surcharge: string}>}>
     */
    private function buildOptionGroups(\WC_Product $product): array
    {
        $groups = [];
        $base = CatalogPrice::base($product)->display($product)->amount;

        foreach (ProductOptions::registry()->getForProduct($product->get_id()) as $group) {
            $options = [];
            foreach (ProductOptions::prices()->forGroup($product, $group) as $price) {
                $shown = $price->display($product);
                $options[] = [
                    'label' => $price->label,
                    'price' => $shown->html(),
                    'surcharge' => $this->surchargeHtml($shown->amount - $base),
                ];
            }

            if ($options !== []) {
                $groups[] = ['label' => $group->label, 'options' => $options];
            }
        }

        return $groups;
    }

    private function surchargeHtml(float $amount): string
    {
        $cents = (int) round($amount * 100);

        return $cents > 0 ? (string) wc_price($cents / 100, ['decimals' => $cents % 100 === 0 ? 0 : 2]) : '';
    }

    /**
     * @return array<int, array{name: string, price: string}>
     */
    private function buildToppings(\WC_Product $product): array
    {
        $extras = ProductOptions::registry()->getByKey($product->get_id(), 'extra-opties');
        if (!$extras instanceof ResolvedOptionGroup) {
            return [];
        }

        $toppings = [];
        foreach ($extras->options as $option) {
            if (!$option->available) {
                continue;
            }
            $toppings[] = [
                'name' => $option->label,
                'price' => DisplayPrice::fromCatalog($product, $option->priceDelta)->html(),
            ];
        }

        return $toppings;
    }
}
