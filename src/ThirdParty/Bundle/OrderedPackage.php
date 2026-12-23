<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final readonly class OrderedPackage
{
    /**
     * @param non-empty-list<non-empty-list<\WC_Order_Item_Product>> $copies
     */
    public function __construct(
        public int $bundleId,
        public string $title,
        public float $savings,
        public array $copies,
    ) {
    }

    public function quantity(): int
    {
        return count($this->copies);
    }

    /**
     * @return list<PackageLine>
     */
    public function lines(): array
    {
        return array_map(PackageLine::fromOrderItem(...), $this->copies[0]);
    }

    /**
     * @return list<non-empty-list<\WC_Order_Item_Product>>
     */
    public function dishes(): array
    {
        return array_map(
            fn (int $dish): array => array_map(static fn (array $copy): \WC_Order_Item_Product => $copy[$dish], $this->copies),
            array_keys($this->copies[0]),
        );
    }
}
