<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Config\OptionsRepository;

final readonly class PageAnalytics
{
    public function __construct(
        public ?Ga4Item $viewedItem,
        public ?Ga4Items $checkoutItems,
        public ?Ga4Items $cartItems,
        public ?Ga4Items $reorderedItems,
        public ?string $deliveryHost,
    ) {
    }

    public static function current(): self
    {
        $deliveryHost = self::deliveryHost();

        if (!function_exists('WC')) {
            return new self(null, null, null, null, $deliveryHost);
        }

        return new self(self::viewedItem(), self::checkoutItems(), self::cartItems(), self::reorderedItems(), $deliveryHost);
    }

    /**
     * @return array{viewedItem: array{item_id: string, item_name: string, price: float, quantity: int}|null, checkout: array{value: float, items: list<array{item_id: string, item_name: string, price: float, quantity: int}>}|null, cart: array{value: float, items: list<array{item_id: string, item_name: string, price: float, quantity: int}>}|null, reordered: array{value: float, items: list<array{item_id: string, item_name: string, price: float, quantity: int}>}|null, deliveryHost: string|null, isMeasuring: bool}
     */
    public function toArray(): array
    {
        return [
            'viewedItem' => $this->viewedItem?->toArray(),
            'checkout' => $this->checkoutItems?->basket(),
            'cart' => $this->cartItems?->basket(),
            'reordered' => $this->reorderedItems?->basket(),
            'deliveryHost' => $this->deliveryHost,
            'isMeasuring' => Measuring::isOn(),
        ];
    }

    private static function deliveryHost(): ?string
    {
        $url = OptionsRepository::instance()->restaurant()->deliveryUrl();
        $host = $url === null ? null : parse_url($url, PHP_URL_HOST);

        return is_string($host) && $host !== '' ? strtolower($host) : null;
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

    private static function cartItems(): ?Ga4Items
    {
        $cart = WC()->cart;
        if (!is_cart() || !$cart instanceof \WC_Cart || $cart->is_empty()) {
            return null;
        }

        return Ga4Items::fromCart($cart);
    }

    private static function reorderedItems(): ?Ga4Items
    {
        $cart = WC()->cart;

        return is_cart() && $cart instanceof \WC_Cart ? AnalyticsFlash::takeReordered($cart) : null;
    }
}
