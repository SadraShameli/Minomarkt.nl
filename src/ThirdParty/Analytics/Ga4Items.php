<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\ThirdParty\Bundle\BundleCart;
use App\ThirdParty\Bundle\BundleReference;
use App\ThirdParty\Bundle\CartPackage;
use App\ThirdParty\Bundle\OrderContents;
use App\ThirdParty\Bundle\OrderedPackage;
use App\ThirdParty\Woo\CartAdditions;

final readonly class Ga4Items
{
    /**
     * @param list<Ga4Item> $items
     */
    private function __construct(
        private array $items,
        private float $value,
    ) {
    }

    public static function fromOrder(\WC_Order $order): self
    {
        $items = array_map(static fn (\WC_Order_Item_Product|OrderedPackage $entry): Ga4Item => $entry instanceof OrderedPackage
            ? Ga4Item::fromOrderedPackage($entry, $order)
            : new Ga4Item(
                (string) $entry->get_product_id(),
                $entry->get_name(),
                round((float) $order->get_item_total($entry, true), wc_get_price_decimals()),
                max(1, $entry->get_quantity()),
            ), OrderContents::marked($order)->entries);

        return new self($items, round((float) $order->get_total(), wc_get_price_decimals()));
    }

    public static function fromCart(\WC_Cart $cart): self
    {
        return new self(self::itemsOf($cart, CartAdditions::quantities($cart)), round((float) $cart->get_total('edit'), wc_get_price_decimals()));
    }

    /**
     * @param array<string, int> $lines
     */
    public static function addedToCart(\WC_Cart $cart, array $lines): self
    {
        $items = self::itemsOf($cart, $lines);
        $values = array_map(static fn (Ga4Item $item): float => $item->price * $item->quantity, $items);

        return new self($items, round(array_sum($values), wc_get_price_decimals()));
    }

    public function first(): ?Ga4Item
    {
        return $this->items[0] ?? null;
    }

    public function value(): float
    {
        return $this->value;
    }

    /**
     * @return list<array{item_id: string, item_name: string, price: float, quantity: int}>
     */
    public function toArray(): array
    {
        return array_map(static fn (Ga4Item $item): array => $item->toArray(), $this->items);
    }

    /**
     * @return array{value: float, items: list<array{item_id: string, item_name: string, price: float, quantity: int}>}
     */
    public function basket(): array
    {
        return ['value' => $this->value, 'items' => $this->toArray()];
    }

    /**
     * @param array<string, int> $lines
     * @return list<Ga4Item>
     */
    private static function itemsOf(\WC_Cart $cart, array $lines): array
    {
        $packages = CartPackage::inCart($cart);
        $groups = BundleCart::computeGroups($cart);
        $items = [];
        foreach (array_intersect_key($cart->get_cart(), $lines) as $key => $item) {
            $token = BundleReference::inItem($item)->token ?? '';
            if ($token === '') {
                $items[] = Ga4Item::fromCartItem($item, $lines[$key]);
                continue;
            }

            $group = array_find_key($packages, static fn (CartPackage $package): bool => $package->contains($token));
            if ($group !== null) {
                $items[$group] ??= Ga4Item::fromPackage($packages[$group], $groups[$token]['discount'] ?? 0.0, $packages[$group]->copiesIn($lines));
            }
        }

        return array_values($items);
    }
}
