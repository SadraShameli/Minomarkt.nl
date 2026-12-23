<?php

declare(strict_types=1);

namespace App\Helpers;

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
        public ?Toast $toast,
        public array $messages,
    ) {
    }
}
