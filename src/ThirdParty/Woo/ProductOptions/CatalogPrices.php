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
        $parentId = (int) $product->get_parent_id();
        $productId = $parentId > 0 ? $parentId : (int) $product->get_id();
        foreach ($this->registry->getForProduct($productId) as $group) {
            if (!$group->isRequired) {
                continue;
            }
            if ($group->condition !== null || $group->selectionType !== SelectionType::Single || $group->minSelections > 1) {
                throw new CatalogPriceUnavailable($productId, CatalogPriceIssue::UnsupportedSelections);
            }
            $options = $this->availableOptions($group);
            if ($options === []) {
                throw new CatalogPriceUnavailable($productId, CatalogPriceIssue::UnavailableSelections);
            }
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

    /** @return list<ResolvedOption> */
    private function availableOptions(ResolvedOptionGroup $group): array
    {
        return array_values(array_filter($group->options, static fn (ResolvedOption $option): bool => $option->available));
    }
}
