<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Order\OrderMeta;

final readonly class OrderedOptions
{
    /**
     * @param list<array<array-key, mixed>> $stored
     */
    private function __construct(private array $stored)
    {
    }

    public static function of(\WC_Order_Item_Product $item): self
    {
        $stored = json_decode((string) $item->get_meta(OrderMeta::ITEM_OPTIONS->value, true), true);

        return new self(is_array($stored) ? array_values(array_filter($stored, is_array(...))) : []);
    }

    /**
     * @return array<string, list<string>>
     */
    public function input(): array
    {
        $input = [];
        foreach ($this->stored as $choice) {
            $group = (string) ($choice['group'] ?? '');
            $slug = (string) ($choice['slug'] ?? '');
            if ($group !== '' && $slug !== '') {
                $input[$group][] = $slug;
            }
        }

        return $input;
    }

    /**
     * @return list<DishChoice>
     */
    public function choices(): array
    {
        return DishChoice::listOf($this->stored);
    }

    public function surcharge(): float
    {
        return array_sum(array_map(static fn (array $choice): float => (float) ($choice['priceDelta'] ?? 0.0), $this->stored));
    }
}
