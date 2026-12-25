<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final readonly class OrderContents
{
    /**
     * @param list<\WC_Order_Item_Product|OrderedPackage> $entries
     * @param list<string> $unknownPackages
     */
    private function __construct(
        public array $entries,
        public array $unknownPackages = [],
    ) {
    }

    public static function marked(\WC_Order $order): self
    {
        $entries = [];
        $marks = [];
        $copies = [];
        foreach (self::products($order) as $item) {
            $mark = PackageMark::of($item);
            if ($mark === null) {
                $entries[] = $item;
                continue;
            }
            $copies[$mark->token][] = $item;
            if (!isset($marks[$mark->token])) {
                $marks[$mark->token] = $mark;
                $entries[] = $mark->token;
            }
        }

        $groups = [];
        foreach ($copies as $token => $items) {
            $groups[self::identityOf($marks[$token], $items)][] = $items;
        }

        $contents = [];
        foreach ($entries as $entry) {
            if (!is_string($entry)) {
                $contents[] = $entry;
                continue;
            }
            $mark = $marks[$entry];
            $identity = self::identityOf($mark, $copies[$entry]);
            if (isset($groups[$identity])) {
                $contents[] = new OrderedPackage($mark->bundleId, $mark->title, $mark->savings, $groups[$identity]);
                unset($groups[$identity]);
            }
        }

        return new self($contents);
    }

    public static function recognised(\WC_Order $order): self
    {
        $contents = self::marked($order);
        $recognition = new PackageRecognition($order, array_diff_key(PackageRecognition::discounts($order), array_flip($contents->packageTitles())));

        return new self(...$recognition->read($contents->entries));
    }

    /**
     * @return list<string>
     */
    public function packageTitles(): array
    {
        $packages = array_filter($this->entries, static fn (\WC_Order_Item_Product|OrderedPackage $entry): bool => $entry instanceof OrderedPackage);

        return array_values(array_map(static fn (OrderedPackage $package): string => $package->title, $packages));
    }

    public function count(): int
    {
        return array_sum(array_map(
            static fn (\WC_Order_Item_Product|OrderedPackage $entry): int => $entry instanceof OrderedPackage ? $entry->quantity() : (int) $entry->get_quantity(),
            $this->entries,
        ));
    }

    /**
     * @return list<\WC_Order_Item_Product>
     */
    private static function products(\WC_Order $order): array
    {
        return array_values(array_filter($order->get_items(), static fn (\WC_Order_Item $item): bool => $item instanceof \WC_Order_Item_Product));
    }

    /**
     * @param list<\WC_Order_Item_Product> $items
     */
    private static function identityOf(PackageMark $mark, array $items): string
    {
        $dishes = array_map(static function (\WC_Order_Item_Product $item): array {
            $line = PackageLine::fromOrderItem($item);

            return [$line->productId, $line->quantity, $line->selections];
        }, $items);

        return (string) wp_json_encode([$mark->bundleId, $mark->savings, $dishes]);
    }
}
