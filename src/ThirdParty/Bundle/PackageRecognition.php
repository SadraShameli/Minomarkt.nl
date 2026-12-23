<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\ThirdParty\Woo\ProductOptions\OrderedOptions;

final readonly class PackageRecognition
{
    private const float ROUNDING_PER_PACKAGE = 0.02;

    /**
     * @param array<string, float> $discounts
     */
    public function __construct(private \WC_Order $order, private array $discounts)
    {
    }

    /**
     * @return array<string, float>
     */
    public static function discounts(\WC_Order $order): array
    {
        $label = BundleDiscount::labelFor('');
        $discounts = [];
        foreach ($order->get_fees() as $fee) {
            $name = html_entity_decode((string) $fee->get_name(), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            $amount = -((float) $fee->get_total() + (float) $fee->get_total_tax());
            if ($amount > 0 && str_starts_with($name, $label)) {
                $title = substr($name, strlen($label));
                $discounts[$title] = ($discounts[$title] ?? 0.0) + $amount;
            }
        }

        return $discounts;
    }

    /**
     * @param list<\WC_Order_Item_Product|OrderedPackage> $entries
     * @return array{list<\WC_Order_Item_Product|OrderedPackage>, list<string>}
     */
    public function read(array $entries): array
    {
        $bundles = $this->bundles();
        $runs = $this->runs($entries, $bundles);
        $certain = array_filter($bundles, fn (Bundle $bundle, string $title): bool => $this->isCertain(
            $bundle,
            $this->discounts[$title],
            $runs[$bundle->id] ?? [],
            $entries,
        ), ARRAY_FILTER_USE_BOTH);

        $packages = [];
        $taken = [];
        foreach ($certain as $title => $bundle) {
            foreach ($runs[$bundle->id] as $start => $items) {
                $packages[$start] = new OrderedPackage($bundle->id, $title, 0.0, [$items]);
                $taken += array_fill_keys(range($start, $start + count($items) - 1), true);
            }
        }

        $read = [];
        foreach ($entries as $position => $entry) {
            if (isset($packages[$position])) {
                $read[] = $packages[$position];
            } elseif (!isset($taken[$position])) {
                $read[] = $entry;
            }
        }

        return [$read, array_map(strval(...), array_keys(array_diff_key($this->discounts, $certain)))];
    }

    /**
     * @return array<string, Bundle>
     */
    private function bundles(): array
    {
        if ($this->discounts === []) {
            return [];
        }

        $byTitle = [];
        foreach (Bundle::published() as $bundle) {
            $byTitle[$bundle->title][] = $bundle;
        }

        return array_map(
            static fn (array $bundles): Bundle => $bundles[0],
            array_filter(array_intersect_key($byTitle, $this->discounts), static fn (array $bundles): bool => count($bundles) === 1),
        );
    }

    /**
     * @param list<\WC_Order_Item_Product|OrderedPackage> $entries
     * @param array<string, Bundle> $bundles
     * @return array<int, array<int, non-empty-list<\WC_Order_Item_Product>>>
     */
    private function runs(array $entries, array $bundles): array
    {
        $runs = [];
        $position = 0;
        while ($position < count($entries)) {
            $matches = [];
            foreach ($bundles as $bundle) {
                $items = self::runAt($entries, $position, $bundle);
                if ($items !== []) {
                    $matches[$bundle->id] = $items;
                }
            }
            if (count($matches) !== 1) {
                ++$position;
                continue;
            }
            $runs[array_key_first($matches)][$position] = array_first($matches);
            $position += count(array_first($matches));
        }

        return $runs;
    }

    /**
     * @param list<\WC_Order_Item_Product|OrderedPackage> $entries
     * @return list<\WC_Order_Item_Product>
     */
    private static function runAt(array $entries, int $position, Bundle $bundle): array
    {
        $run = [];
        foreach (array_values($bundle->items) as $offset => $expected) {
            $item = $entries[$position + $offset] ?? null;
            if (!$item instanceof \WC_Order_Item_Product || $item->get_product_id() !== $expected->productId || (int) $item->get_quantity() !== $expected->quantity) {
                return [];
            }
            $run[] = $item;
        }

        return $run;
    }

    /**
     * @param array<int, non-empty-list<\WC_Order_Item_Product>> $runs
     * @param list<\WC_Order_Item_Product|OrderedPackage> $entries
     */
    private function isCertain(Bundle $bundle, float $discount, array $runs, array $entries): bool
    {
        if ($runs === []) {
            return false;
        }

        $savings = array_sum(array_map(fn (array $items): float => round($bundle->savingsOn($this->baseTotal($items)), wc_get_price_decimals()), $runs));
        if (abs($savings - $discount) <= self::ROUNDING_PER_PACKAGE * count($runs)) {
            return true;
        }

        return count($runs) === 1 && !self::hasSpareDish($bundle, array_first($runs), $entries);
    }

    /**
     * @param non-empty-list<\WC_Order_Item_Product> $items
     */
    private function baseTotal(array $items): float
    {
        return array_sum(array_map(
            fn (\WC_Order_Item_Product $item): float => (float) $this->order->get_line_subtotal($item, true, false) - OrderedOptions::of($item)->surcharge() * $item->get_quantity(),
            $items,
        ));
    }

    /**
     * @param non-empty-list<\WC_Order_Item_Product> $run
     * @param list<\WC_Order_Item_Product|OrderedPackage> $entries
     */
    private static function hasSpareDish(Bundle $bundle, array $run, array $entries): bool
    {
        $products = array_map(static fn (BundleItem $item): int => $item->productId, $bundle->items);

        return array_any($entries, static fn (\WC_Order_Item_Product|OrderedPackage $entry): bool => $entry instanceof \WC_Order_Item_Product
            && !in_array($entry, $run, true)
            && in_array($entry->get_product_id(), $products, true));
    }
}
