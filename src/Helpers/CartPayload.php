<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Analytics\Ga4Item;

final readonly class CartPayload
{
    /**
     * @param list<CartItemResponse> $items
     * @param list<Toast> $messages
     */
    public function __construct(
        public bool $ok,
        public int $cartCount,
        public string $cartTotalHtml,
        public array $items,
        public string $cartPageHtml,
        public ?string $addedItemKey,
        public ?Ga4Item $addedPackage,
        public ?string $replacedItemKey,
        public ?Toast $toast,
        public array $messages,
    ) {
    }
}
