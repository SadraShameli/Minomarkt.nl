<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class CatalogPrices
{
    private const int MAX_COMBINATIONS = 128;

    public function __construct(private OptionGroupRegistry $registry)
    {
    }

    /** @return list<CatalogPrice> */
    public function forGroup(\WC_Product $product, ResolvedOptionGroup $group): array
    {
        $base = CatalogPrice::base($product);

        return array_map(static fn (ResolvedOption $option): CatalogPrice => $base->withOption($option, $option->label), $this->availableOptions($group));
    }

    /** @return non-empty-list<CatalogPrice> */
    public function requiredChoices(\WC_Product $product): array
    {
        $prices = [CatalogPrice::base($product)];
        $productId = self::ownerId($product);
        foreach ($this->requiredGroups($product) as $group) {
            $options = $this->requiredOptions($productId, $group);
            if (count($prices) > intdiv(self::MAX_COMBINATIONS, count($options))) {
                throw new CatalogPriceUnavailable($productId, CatalogPriceIssue::TooManySelections);
            }
            $expanded = [];
            foreach ($prices as $price) {
                foreach ($options as $option) {
                    $label = $group->label . ': ' . $option->label;
                    $expanded[] = $price->withOption($option, $price->label === '' ? $label : $price->label . ', ' . $label);
                }
            }
            $prices = $expanded;
        }

        return $prices;
    }

    /** @return non-empty-list<CatalogPrice> */
    public function priceDrivingChoices(\WC_Product $product): array
    {
        $productId = self::ownerId($product);
        $groups = array_map(fn (ResolvedOptionGroup $group): array => $this->optionsByPrice($productId, $group), $this->requiredGroups($product));

        $driving = null;
        $widest = 0.0;
        foreach ($groups as $index => $options) {
            $spread = self::spread($options);
            if ($spread > $widest) {
                $driving = $index;
                $widest = $spread;
            }
        }

        $base = CatalogPrice::base($product);
        foreach ($groups as $index => $options) {
            if ($index !== $driving) {
                $base = $base->withOption($options[0], '');
            }
        }

        if ($driving === null) {
            return [$base];
        }

        return array_map(static fn (ResolvedOption $option): CatalogPrice => $base->withOption($option, $option->label), $groups[$driving]);
    }

    public function dependsOnChoice(\WC_Product $product): bool
    {
        return array_any(
            $this->registry->getForProduct(self::ownerId($product)),
            function (ResolvedOptionGroup $group): bool {
                $options = $this->availableOptions($group);

                return $group->isRequired && $options !== [] && self::spread($options) > 0;
            },
        );
    }

    private static function ownerId(\WC_Product $product): int
    {
        $parentId = (int) $product->get_parent_id();

        return $parentId > 0 ? $parentId : (int) $product->get_id();
    }

    /** @return list<ResolvedOptionGroup> */
    private function requiredGroups(\WC_Product $product): array
    {
        $productId = self::ownerId($product);
        $groups = [];
        foreach ($this->registry->getForProduct($productId) as $group) {
            if (!$group->isRequired) {
                continue;
            }
            if ($group->condition !== null || $group->selectionType !== SelectionType::Single || $group->minSelections > 1) {
                throw new CatalogPriceUnavailable($productId, CatalogPriceIssue::UnsupportedSelections);
            }
            $groups[] = $group;
        }

        return $groups;
    }

    /** @return non-empty-list<ResolvedOption> */
    private function requiredOptions(int $productId, ResolvedOptionGroup $group): array
    {
        $options = $this->availableOptions($group);
        if ($options === []) {
            throw new CatalogPriceUnavailable($productId, CatalogPriceIssue::UnavailableSelections);
        }

        return $options;
    }

    /** @return non-empty-list<ResolvedOption> */
    private function optionsByPrice(int $productId, ResolvedOptionGroup $group): array
    {
        $options = $this->requiredOptions($productId, $group);
        usort($options, static fn (ResolvedOption $a, ResolvedOption $b): int => $a->priceDelta <=> $b->priceDelta);

        return $options;
    }

    /** @param non-empty-list<ResolvedOption> $options */
    private static function spread(array $options): float
    {
        $deltas = array_map(static fn (ResolvedOption $option): float => $option->priceDelta, $options);

        return max($deltas) - min($deltas);
    }

    /** @return list<ResolvedOption> */
    private function availableOptions(ResolvedOptionGroup $group): array
    {
        return array_values(array_filter($group->options, static fn (ResolvedOption $option): bool => $option->available));
    }
}
