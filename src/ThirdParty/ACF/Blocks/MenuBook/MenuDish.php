<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Helpers\HtmlText;
use App\Product\ProductLabel;

final readonly class MenuDish
{
    /**
     * @param list<ProductLabel> $labels
     * @param list<MenuSize> $sizes
     * @param list<MenuExtra> $extras
     */
    private function __construct(
        public int $id,
        public string $name,
        public string $url,
        public string $description,
        public string $allergens,
        public array $labels,
        public array $sizes,
        public array $extras,
        public string $price,
        public bool $isOrderable,
        public bool $isInStock,
    ) {
    }

    /**
     * @param array<string, mixed> $product
     */
    public static function of(array $product): self
    {
        return new self(
            id: (int) $product['id'],
            name: HtmlText::plain((string) $product['title']),
            url: (string) $product['url'],
            description: HtmlText::plain((string) $product['description']),
            allergens: (string) $product['allergens'],
            labels: $product['labels'],
            sizes: $product['sizes'],
            extras: $product['extras'],
            price: (string) $product['price'],
            isOrderable: (bool) $product['orderable'],
            isInStock: (bool) $product['in_stock'],
        );
    }

    public function labelValues(): string
    {
        return implode(' ', array_map(static fn (ProductLabel $label): string => $label->value, $this->labels));
    }

    public function has(MenuExtra $extra): bool
    {
        return array_any($this->extras, static fn (MenuExtra $own): bool => $own->equals($extra));
    }

    /**
     * @return list<string>
     */
    public function sizeLabels(): array
    {
        return array_map(static fn (MenuSize $size): string => $size->label, $this->sizes);
    }
}
