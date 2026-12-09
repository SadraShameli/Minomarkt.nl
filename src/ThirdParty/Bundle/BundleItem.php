<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

final readonly class BundleItem
{
    public function __construct(
        public int $productId,
        public int $quantity,
    ) {
    }
}
