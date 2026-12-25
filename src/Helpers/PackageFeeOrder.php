<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Bundle\BundleDiscount;
use App\ThirdParty\Bundle\CartPackage;
use App\ThirdParty\Bundle\OrderContents;
use App\ThirdParty\Bundle\OrderedPackage;

final readonly class PackageFeeOrder
{
    /**
     * @param list<string> $labels
     */
    private function __construct(private array $labels)
    {
    }

    public static function ofCart(\WC_Cart $cart): self
    {
        return self::ofTitles(array_map(static fn (CartPackage $package): string => $package->title, array_values(CartPackage::inCart($cart))));
    }

    public static function ofOrder(\WC_Order $order): self
    {
        $packages = array_filter(OrderContents::marked($order)->entries, static fn (\WC_Order_Item_Product|OrderedPackage $entry): bool => $entry instanceof OrderedPackage);

        return self::ofTitles(array_map(static fn (OrderedPackage $package): string => $package->title, array_values($packages)));
    }

    /**
     * @template T
     * @param array<array-key, T> $fees
     * @param callable(T): string $labelOf
     * @return list<T>
     */
    public function sorted(array $fees, callable $labelOf): array
    {
        $fees = array_values($fees);
        usort($fees, fn (mixed $a, mixed $b): int => $this->position($labelOf($a)) <=> $this->position($labelOf($b)));

        return $fees;
    }

    /**
     * @param list<string> $titles
     */
    private static function ofTitles(array $titles): self
    {
        return new self(array_map(BundleDiscount::labelFor(...), $titles));
    }

    private function position(string $label): int
    {
        $position = array_search($label, $this->labels, true);

        return $position === false ? count($this->labels) : $position;
    }
}
