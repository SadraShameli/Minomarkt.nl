<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Order\OrderMeta;
use App\Order\OrderSource;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

final class Reorder implements Bootable
{
    public const ACTION = 'mino_reorder';

    private const SESSION_ORIGIN = 'mino_reorder_origin';

    private const SESSION_CART_TOTALS = 'cart_totals';

    private const ORIGIN_TTL_SECONDS = 2 * HOUR_IN_SECONDS;

    public function boot(): void
    {
        add_action('admin_post_' . self::ACTION, [$this, 'handle']);
        add_action('admin_post_nopriv_' . self::ACTION, [$this, 'handle']);
        add_action('woocommerce_checkout_create_order', [$this, 'stampOrigin']);
        add_action('woocommerce_cart_emptied', [$this, 'forgetOrigin']);
    }

    public function handle(): void
    {
        if (!function_exists('WC')) {
            wp_safe_redirect(home_url('/'));
            exit;
        }

        wc_load_cart();

        $session = WC()->session;
        if ($session instanceof \WC_Session_Handler && !$session->has_session()) {
            $session->set_customer_session_cookie(true);
        }

        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::Reorder, ClientAddress::forRateLimiting())) {
            $this->redirectWithError();
        }

        $orderId = isset($_GET['order_id']) ? absint($_GET['order_id']) : 0;
        $rawKey = $_GET['key'] ?? '';
        $cleanKey = is_string($rawKey) ? wc_clean(wp_unslash($rawKey)) : '';
        $orderKey = is_string($cleanKey) ? $cleanKey : '';

        $order = $orderId > 0 ? wc_get_order($orderId) : false;
        if (!$order instanceof \WC_Order || $orderKey === '' || !hash_equals((string) $order->get_order_key(), $orderKey)) {
            $this->redirectWithError();
        }

        if (!OptionsRepository::instance()->shopping()->isShoppingEnabled()) {
            $this->redirectWithError();
        }

        $cart = WC()->cart;
        if (!$cart instanceof \WC_Cart) {
            $this->redirectWithError();
        }
        $cart->get_cart();

        $originalPost = $_POST;

        $added = 0;
        $skipped = [];

        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }

            $product = $item->get_product();
            if (!$product instanceof \WC_Product || !$product->is_purchasable() || !$product->is_in_stock()) {
                $skipped[] = $item->get_name();
                continue;
            }

            $quantity = (int) $item->get_quantity();
            $variationId = $product instanceof \WC_Product_Variation ? $product->get_id() : 0;
            $variationAttrs = $product instanceof \WC_Product_Variation ? $product->get_variation_attributes() : [];
            $parentId = $product instanceof \WC_Product_Variation ? $product->get_parent_id() : $product->get_id();

            $_POST[ProductOptionsPipeline::POST_KEY] = $this->selectionsAsPostInput($item);

            $passed = (bool) apply_filters('woocommerce_add_to_cart_validation', true, $parentId, $quantity, $variationId, $variationAttrs);
            $cartItemKey = $passed ? $cart->add_to_cart($parentId, $quantity, $variationId, $variationAttrs) : false;

            if ($cartItemKey === false) {
                $skipped[] = $item->get_name();
                continue;
            }

            $added++;
        }

        $_POST = $originalPost;

        if ($added === 0) {
            wc_add_notice(__('Geen producten uit deze bestelling konden opnieuw worden toegevoegd.', 'minomarkt'), 'error');
            wp_safe_redirect(wc_get_cart_url());
            exit;
        }

        if ($session instanceof \WC_Session) {
            $session->set(self::SESSION_ORIGIN, time());
            $session->set(self::SESSION_CART_TOTALS, null);
        }

        if ($skipped !== []) {
            wc_add_notice(
                sprintf(
                    /* translators: %s: comma-separated product names */
                    __('Sommige producten zijn niet meer beschikbaar en zijn overgeslagen: %s', 'minomarkt'),
                    implode(', ', $skipped),
                ),
                'notice',
            );
        }

        wc_add_notice(
            sprintf(
                /* translators: %d: count */
                _n('%d product opnieuw toegevoegd.', '%d producten opnieuw toegevoegd.', $added, 'minomarkt'),
                $added,
            ),
            'success',
        );

        wp_safe_redirect(wc_get_cart_url());
        exit;
    }

    public function stampOrigin(\WC_Order $order): void
    {
        $session = function_exists('WC') ? WC()->session : null;
        if (!$session instanceof \WC_Session) {
            return;
        }

        $markedAt = $session->get(self::SESSION_ORIGIN);
        $session->__unset(self::SESSION_ORIGIN);

        if (!is_int($markedAt) || $markedAt <= 0 || time() - $markedAt > self::ORIGIN_TTL_SECONDS) {
            return;
        }

        $order->update_meta_data(OrderMeta::ORDER_ORIGIN->value, OrderSource::ReorderLink->value);
    }

    public function forgetOrigin(): void
    {
        $session = function_exists('WC') ? WC()->session : null;
        if ($session instanceof \WC_Session) {
            $session->__unset(self::SESSION_ORIGIN);
        }
    }

    /**
     * @return array<string, array<int, string>>
     */
    private function selectionsAsPostInput(\WC_Order_Item_Product $item): array
    {
        $raw = $item->get_meta(OrderMeta::ITEM_OPTIONS->value, true);
        if (!is_string($raw) || $raw === '') {
            return [];
        }

        $decoded = json_decode($raw, true);
        if (!is_array($decoded)) {
            return [];
        }

        $byGroup = [];
        foreach ($decoded as $selection) {
            if (!is_array($selection)) {
                continue;
            }
            $group = (string) ($selection['group'] ?? '');
            $slug = (string) ($selection['slug'] ?? '');
            if ($group === '' || $slug === '') {
                continue;
            }
            $byGroup[$group][] = $slug;
        }

        return $byGroup;
    }

    private function redirectWithError(): never
    {
        wc_add_notice(__('Bestelling kon niet opnieuw worden geplaatst.', 'minomarkt'), 'error');
        wp_safe_redirect(wc_get_cart_url());
        exit;
    }
}
