<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final readonly class Ga4Items
{
    /**
     * @param list<Ga4Item> $items
     */
    private function __construct(private array $items)
    {
    }

    public static function fromOrder(\WC_Order $order): self
    {
        $items = [];
        foreach ($order->get_items() as $line) {
            if (!$line instanceof \WC_Order_Item_Product) {
                continue;
            }

            $items[] = new Ga4Item(
                (string) $line->get_product_id(),
                $line->get_name(),
                round((float) $order->get_item_total($line, true), wc_get_price_decimals()),
                max(1, $line->get_quantity()),
            );
        }

        return new self($items);
    }

    public static function fromCart(\WC_Cart $cart): self
    {
        $items = [];
        foreach ($cart->get_cart() as $line) {
            $product = $line['data'] ?? null;
            if ($product instanceof \WC_Product) {
                $items[] = Ga4Item::fromProduct($product, (int) ($line['quantity'] ?? 1));
            }
        }

        return new self($items);
    }

    public function isEmpty(): bool
    {
        return $this->items === [];
    }

    public function value(): float
    {
        return round(array_sum(array_map(static fn (Ga4Item $item): float => $item->price * $item->quantity, $this->items)), wc_get_price_decimals());
    }

    /**
     * @return list<array{item_id: string, item_name: string, price: float, quantity: int}>
     */
    public function toArray(): array
    {
        return array_map(static fn (Ga4Item $item): array => $item->toArray(), $this->items);
    }
}
