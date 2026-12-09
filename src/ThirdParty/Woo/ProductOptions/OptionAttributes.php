<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionAttributes
{
    /**
     * @param array<int|string, mixed> $selections
     * @return array<int, array{label: string, value: string, deltaHtml: string}>
     */
    public static function group(array $selections): array
    {
        /** @var array<string, array{values: array<int, string>, delta: float}> $grouped */
        $grouped = [];
        foreach ($selections as $raw) {
            $selection = OptionSelection::fromMeta($raw);
            if ($selection === null) {
                continue;
            }
            $grouped[$selection->groupLabel] ??= ['values' => [], 'delta' => 0.0];
            $grouped[$selection->groupLabel]['values'][] = $selection->label;
            $grouped[$selection->groupLabel]['delta'] += $selection->priceDelta;
        }

        $attributes = [];
        foreach ($grouped as $groupLabel => $entry) {
            $attributes[] = [
                'label' => $groupLabel,
                'value' => implode(', ', $entry['values']),
                'deltaHtml' => $entry['delta'] > 0 ? '+' . wc_price($entry['delta']) : '',
            ];
        }

        return $attributes;
    }

    /**
     * @return array<int, array{label: string, value: string, deltaHtml: string}>
     */
    public static function fromFormattedMeta(\WC_Order_Item_Product $item): array
    {
        $attributes = [];
        foreach ($item->get_formatted_meta_data('_', true) as $meta) {
            $label = wp_strip_all_tags((string) $meta->display_key);
            $value = wp_strip_all_tags((string) $meta->display_value);
            if ($label === '' || $value === '') {
                continue;
            }
            $attributes[] = ['label' => $label, 'value' => $value, 'deltaHtml' => ''];
        }

        return $attributes;
    }
}
