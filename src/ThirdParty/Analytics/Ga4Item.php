<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\ThirdParty\Bundle\Bundle;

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

    public static function bundleId(int $bundleId): string
    {
        return 'bundle_' . $bundleId;
    }

    public static function fromBundle(Bundle $bundle): self
    {
        return new self(
            self::bundleId($bundle->id),
            $bundle->title,
            round($bundle->bundlePrice(), wc_get_price_decimals()),
            1,
        );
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
