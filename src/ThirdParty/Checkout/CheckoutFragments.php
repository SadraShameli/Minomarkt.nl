<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Helpers\CartContext;
use Timber\Timber;

final class CheckoutFragments implements Bootable
{
    private const REVIEW_ORDER_TABLE_KEY = '.woocommerce-checkout-review-order-table';

    private const SUMMARY_TOTALS_KEY = '[data-mino-summary-fragment="checkout"]';

    private const COUNT_KEY = '[data-mino-checkout-count]';

    private const DISHES_KEY = '[data-mino-checkout-dishes]';

    private const LOYALTY_SUMMARY_KEY = '[data-mino-loyalty-summary]';

    private const COUPON_LIST_KEY = '[data-mino-coupon-list]';

    public function boot(): void
    {
        add_action('woocommerce_checkout_update_order_review', [$this, 'syncPostedFields']);
        add_filter('woocommerce_update_order_review_fragments', [$this, 'addFragments']);
    }

    public function syncPostedFields(mixed $postData): void
    {
        if (!is_string($postData) || $postData === '') {
            return;
        }

        /** @var array<string, mixed> $parsed */
        $parsed = [];
        parse_str($postData, $parsed);

        if ($parsed === []) {
            return;
        }

        $_POST = $_POST + $parsed;
    }

    /**
     * @param array<string, string> $fragments
     * @return array<string, string>
     */
    public function addFragments(array $fragments): array
    {
        $cart = function_exists('WC') ? WC()->cart : null;
        if (!$cart instanceof \WC_Cart || $cart->is_empty()) {
            return $fragments;
        }

        unset($fragments[self::REVIEW_ORDER_TABLE_KEY]);

        $cartContext = CartContext::build();

        $fragments[self::COUNT_KEY] = (string) Timber::compile('checkout/count.twig', ['cart' => $cartContext]);
        $fragments[self::DISHES_KEY] = (string) Timber::compile('checkout/dishes.twig', ['cart' => $cartContext]);
        $fragments[self::SUMMARY_TOTALS_KEY] = (string) Timber::compile('checkout/summary-lines.twig', [
            'cart' => $cartContext,
        ]);

        $fragments[self::LOYALTY_SUMMARY_KEY] = (string) Timber::compile('components/loyalty-summary.twig', [
            'loyalty' => $cartContext['loyalty'],
        ]);
        $fragments[self::COUPON_LIST_KEY] = (string) Timber::compile('components/coupon-list.twig', ['coupons' => $cartContext['coupons']]);

        return $fragments;
    }
}
