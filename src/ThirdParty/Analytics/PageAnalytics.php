<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final readonly class PageAnalytics
{
    public function __construct(
        public ?Ga4Item $viewedItem,
        public ?Ga4Items $checkoutItems,
    ) {
    }

    public static function current(): self
    {
        if (!function_exists('WC')) {
            return new self(null, null);
        }

        return new self(self::viewedItem(), self::checkoutItems());
    }

    /**
     * @return array{viewedItem: array{item_id: string, item_name: string, price: float, quantity: int}|null, checkout: array{value: float, items: list<array{item_id: string, item_name: string, price: float, quantity: int}>}|null}
     */
    public function toArray(): array
    {
        return [
            'viewedItem' => $this->viewedItem?->toArray(),
            'checkout' => $this->checkoutItems === null ? null : [
                'value' => $this->checkoutItems->value(),
                'items' => $this->checkoutItems->toArray(),
            ],
        ];
    }

    private static function viewedItem(): ?Ga4Item
    {
        if (!is_product()) {
            return null;
        }

        $product = wc_get_product(get_queried_object_id());

        return $product instanceof \WC_Product ? Ga4Item::fromProduct($product) : null;
    }

    private static function checkoutItems(): ?Ga4Items
    {
        $cart = WC()->cart;
        if (!is_checkout() || is_wc_endpoint_url() || !$cart instanceof \WC_Cart || $cart->is_empty()) {
            return null;
        }

        return Ga4Items::fromCart($cart);
    }
}
