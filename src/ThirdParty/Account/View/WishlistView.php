<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class WishlistView
{
    /**
     * @param array<int, \WC_Product> $products
     */
    public function __construct(
        public array $products,
    ) {
    }

    public function isEmpty(): bool
    {
        return $this->products === [];
    }
}
