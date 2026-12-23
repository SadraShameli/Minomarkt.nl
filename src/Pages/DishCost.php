<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Config\OptionsRepository;
use App\Product\DepositMode;
use App\Product\DisplayPrice;
use App\Product\Product;

final readonly class DishCost
{
    private function __construct(
        public DisplayPrice $current,
        public ?DisplayPrice $regular,
        public float $deposit,
        public string $suffix,
    ) {
    }

    public static function of(\WC_Product $product): self
    {
        $isDepositCharged = OptionsRepository::instance()->shopping()->depositMode() !== DepositMode::Off;

        return new self(
            current: DisplayPrice::fromCatalog($product, (float) $product->get_price()),
            regular: $product->is_on_sale() ? DisplayPrice::fromCatalog($product, (float) $product->get_regular_price()) : null,
            deposit: $isDepositCharged ? Product::from($product)->depositClass()->amount() : 0.0,
            suffix: $product->get_price_suffix(),
        );
    }

    public function suffixHtml(): string
    {
        if ($this->deposit <= 0) {
            return $this->suffix;
        }

        $amount = (string) wc_price($this->deposit);

        return str_replace($amount, sprintf('<span data-mino-unit="%s">%s</span>', esc_attr((string) $this->deposit), $amount), $this->suffix);
    }
}
