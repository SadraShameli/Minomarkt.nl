<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Listing\Listing;

final readonly class WishlistView
{
    /**
     * @param list<\WC_Product> $products
     */
    public function __construct(
        public array $products,
        public ?Listing $list,
        public string $orderUrl,
    ) {
    }
}
