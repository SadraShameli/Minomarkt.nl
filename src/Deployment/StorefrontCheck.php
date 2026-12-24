<?php

declare(strict_types=1);

namespace App\Deployment;

use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;
use App\Helpers\AddToCartEligibility;
use App\Shop\ShopFacts;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use RuntimeException;

final class StorefrontCheck
{
    private const string MARKER = 'mino-deploy';

    private const string CHECKOUT_FORM = 'name="checkout"';

    private const int TIMEOUT_SECONDS = 20;

    /** @var array<string, \WP_Http_Cookie> */
    private array $cookies = [];

    /**
     * @return list<string>
     */
    public function run(): array
    {
        $shop = ShopFacts::shopUrl();
        $this->open($shop);
        if (!OptionsRepository::instance()->shopping()->isShoppingEnabled()) {
            return [$shop];
        }

        $this->open(add_query_arg('add-to-cart', $this->plainDish()->get_id(), $shop), 302);
        $cart = wc_get_cart_url();
        $this->open($cart);
        $checkout = wc_get_checkout_url();
        if (!str_contains($this->open($checkout), self::CHECKOUT_FORM)) {
            throw new RuntimeException('The checkout opened without its form.');
        }

        return [$shop, $cart, $checkout];
    }

    private function open(string $address, int ...$alsoAllowed): string
    {
        $response = wp_remote_get(add_query_arg(self::MARKER, (string) time(), $address), [
            'timeout' => self::TIMEOUT_SECONDS,
            'redirection' => 0,
            'cookies' => array_values($this->cookies),
        ]);
        if (is_wp_error($response)) {
            throw new RuntimeException(sprintf('%s did not answer: %s', $address, $response->get_error_message()));
        }

        $status = (int) wp_remote_retrieve_response_code($response);
        if (!in_array($status, [200, ...$alsoAllowed], true)) {
            throw new RuntimeException(sprintf('%s answered with status %d.', $address, $status));
        }

        foreach (wp_remote_retrieve_cookies($response) as $cookie) {
            $this->cookies[(string) $cookie->name] = $cookie;
        }

        return wp_remote_retrieve_body($response);
    }

    private function plainDish(): \WC_Product
    {
        $products = wc_get_products(['status' => PostStatus::Publish->value, 'type' => 'simple', 'stock_status' => 'instock', 'limit' => -1]);
        $dish = array_find(
            is_array($products) ? $products : [],
            static fn (mixed $product): bool => $product instanceof \WC_Product
                && AddToCartEligibility::allows($product)
                && ProductOptions::registry()->getForProduct($product->get_id()) === [],
        );

        return $dish ?? throw new RuntimeException('There is no dish without options to try the checkout with.');
    }
}
