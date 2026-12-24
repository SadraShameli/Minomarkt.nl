<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\ThirdParty\Bundle\CartPackage;
use App\ThirdParty\Bundle\OrderedPackage;
use App\ThirdParty\Woo\CartLinePrice;

final readonly class Ga4Item implements \JsonSerializable
{
    public function __construct(
        public string $id,
        public string $name,
        public float $price,
        public int $quantity,
    ) {
    }

    public static function fromProduct(\WC_Product $product, int $quantity = 1): self
    {
        return new self(
            (string) ($product->get_parent_id() ?: $product->get_id()),
            $product->get_name(),
            round((float) wc_get_price_to_display($product), wc_get_price_decimals()),
            max(1, $quantity),
        );
    }

    /**
     * @param array<string, mixed> $item
     */
    public static function fromCartItem(array $item, int $quantity): self
    {
        /** @var \WC_Product $product */
        $product = $item['data'];

        return new self((string) $item['product_id'], $product->get_name(), CartLinePrice::of($item)->unit, max(1, $quantity));
    }

    public static function fromPackage(CartPackage $package, float $savings, int $quantity): self
    {
        return new self(self::packageId($package->bundleId), $package->title, $package->unitPrice($savings), max(1, $quantity));
    }

    public static function fromOrderedPackage(OrderedPackage $package, \WC_Order $order): self
    {
        $dishes = array_map(
            static fn (\WC_Order_Item_Product $line): float => (float) $order->get_line_total($line, true),
            $package->copies[0],
        );

        return new self(
            self::packageId($package->bundleId),
            $package->title,
            round(array_sum($dishes) - $package->savings, wc_get_price_decimals()),
            $package->quantity(),
        );
    }

    private static function packageId(int $bundleId): string
    {
        return 'bundle_' . $bundleId;
    }

    /**
     * @return array{item_id: string, item_name: string, price: float, quantity: int}
     */
    public function jsonSerialize(): array
    {
        return $this->toArray();
    }

    /**
     * @return array{item_id: string, item_name: string, price: float, quantity: int}
     */
    public function toArray(): array
    {
        return [
            'item_id' => $this->id,
            'item_name' => $this->name,
            'price' => $this->price,
            'quantity' => $this->quantity,
        ];
    }
}
