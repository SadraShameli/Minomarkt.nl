<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\HtmlText;
use App\Product\DisplayPrice;

final readonly class DishPrice
{
    private const int WHOLE_DIGITS = 3;

    private const int DECIMALS = 2;

    private const int BLANK = -1;

    /**
     * @param list<int> $wholeDigits
     * @param list<int> $decimalDigits
     */
    private function __construct(
        public array $wholeDigits,
        public array $decimalDigits,
        public string $regular,
    ) {
    }

    public static function of(\WC_Product $product): ?self
    {
        if ($product->get_price() === '' || $product instanceof \WC_Product_Variable || $product instanceof \WC_Product_Grouped || wc_get_price_decimals() !== self::DECIMALS || $product->get_price_suffix() !== '') {
            return null;
        }

        $amount = DisplayPrice::fromCatalog($product, (float) $product->get_price())->amount;
        [$whole, $decimals] = explode('.', number_format($amount, self::DECIMALS, '.', ''));
        if ($amount < 0 || strlen($whole) > self::WHOLE_DIGITS) {
            return null;
        }

        return new self(
            wholeDigits: [
                ...array_fill(0, self::WHOLE_DIGITS - strlen($whole), self::BLANK),
                ...array_map(intval(...), str_split($whole)),
            ],
            decimalDigits: array_map(intval(...), str_split($decimals)),
            regular: $product->is_on_sale() ? HtmlText::plain(DisplayPrice::fromCatalog($product, (float) $product->get_regular_price())->html()) : '',
        );
    }

    /**
     * @return list<int>
     */
    public function digits(): array
    {
        return [...$this->wholeDigits, ...$this->decimalDigits];
    }

    public function shownDigits(): int
    {
        return count(array_filter($this->digits(), static fn (int $digit): bool => $digit !== self::BLANK));
    }
}
