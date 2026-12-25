<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Helpers\DishTile;
use App\Listing\Listing;

final readonly class WishlistView
{
    /**
     * @param list<DishTile> $dishes
     */
    public function __construct(
        public array $dishes,
        public ?Listing $list,
        public string $orderUrl,
    ) {
    }
}
