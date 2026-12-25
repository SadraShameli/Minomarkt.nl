<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\ThirdParty\Account\View\OrderPackageView;
use App\ThirdParty\Bundle\OrderContents;
use App\ThirdParty\Bundle\OrderedPackage;

final readonly class OrderEmailLines
{
    /**
     * @param list<int> $order
     * @param array<int, OrderPackageView> $packages
     * @param list<int> $packaged
     */
    private function __construct(
        private array $order,
        private array $packages,
        private array $packaged,
    ) {
    }

    public static function of(\WC_Order $order): self
    {
        $ids = [];
        $packages = [];
        $packaged = [];
        foreach (OrderContents::marked($order)->entries as $entry) {
            $items = $entry instanceof OrderedPackage ? array_merge(...$entry->copies) : [$entry];
            $entryIds = array_map(static fn (\WC_Order_Item_Product $item): int => $item->get_id(), $items);
            if ($entry instanceof OrderedPackage) {
                $packages[$entryIds[0]] = OrderPackageView::of($order, $entry);
                array_push($packaged, ...$entryIds);
            }
            array_push($ids, ...$entryIds);
        }

        return new self($ids, $packages, $packaged);
    }

    /**
     * @param array<array-key, mixed> $items
     * @return list<\WC_Order_Item_Product>
     */
    public function sorted(array $items): array
    {
        $products = array_values(array_filter($items, static fn (mixed $item): bool => $item instanceof \WC_Order_Item_Product));
        usort($products, fn (\WC_Order_Item_Product $a, \WC_Order_Item_Product $b): int => $this->position($a) <=> $this->position($b));

        return $products;
    }

    public function packageBefore(\WC_Order_Item_Product $item): ?OrderPackageView
    {
        return $this->packages[$item->get_id()] ?? null;
    }

    public function isInPackage(\WC_Order_Item_Product $item): bool
    {
        return in_array($item->get_id(), $this->packaged, true);
    }

    private function position(\WC_Order_Item_Product $item): int
    {
        $position = array_search($item->get_id(), $this->order, true);

        return $position === false ? count($this->order) : $position;
    }
}
