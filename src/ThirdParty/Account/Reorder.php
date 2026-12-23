<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\Order\OrderMeta;
use App\Order\OrderSource;
use App\ThirdParty\Analytics\AnalyticsFlash;
use App\ThirdParty\Woo\CartAdditions;

final class Reorder implements Bootable
{
    public const ACTION = 'mino_reorder';

    private const SESSION_ORIGIN = 'mino_reorder_origin';

    private const SESSION_CART_TOTALS = 'cart_totals';

    private const string SESSION_COOKIE = 'wp_woocommerce_session_';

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

        $orderId = isset($_GET['order_id']) ? absint($_GET['order_id']) : 0;
        $lease = DatabaseLock::lease(DatabaseLockScope::Reorder, $this->visitor() . '#' . $orderId);
        if ($lease === null || $this->isRepeatedClick($orderId)) {
            wp_safe_redirect(wc_get_cart_url());
            exit;
        }

        wc_load_cart();
        $session = WC()->session;
        if ($session instanceof \WC_Session_Handler && !$session->has_session()) {
            $session->set_customer_session_cookie(true);
        }

        $this->reorder($orderId);

        if ($session instanceof \WC_Session_Handler) {
            $session->save_data();
        }
        $lease->release();
        wp_safe_redirect(wc_get_cart_url());
        exit;
    }

    private function reorder(int $orderId): void
    {
        $rawKey = $_GET['key'] ?? '';
        $cleanKey = is_string($rawKey) ? wc_clean(wp_unslash($rawKey)) : '';
        $orderKey = is_string($cleanKey) ? $cleanKey : '';
        $order = $orderId > 0 ? wc_get_order($orderId) : false;
        $cart = WC()->cart;

        if (
            FixedWindowLimiter::tooManyRequests(RateLimitScope::Reorder, ClientAddress::forRateLimiting())
            || !$order instanceof \WC_Order
            || $orderKey === ''
            || !hash_equals((string) $order->get_order_key(), $orderKey)
            || !OptionsRepository::instance()->shopping()->isShoppingEnabled()
            || !$cart instanceof \WC_Cart
        ) {
            wc_add_notice(__('Bestelling kon niet opnieuw worden geplaatst.', 'minomarkt'), 'error');

            return;
        }

        $cart->get_cart();
        $before = CartAdditions::quantities($cart);
        $result = OrderRepeater::repeat($order, $cart);
        $session = WC()->session;
        if ($result->added > 0 && $session instanceof \WC_Session) {
            $session->set(self::SESSION_ORIGIN, time());
            $session->set(self::SESSION_CART_TOTALS, null);
            do_action(AnalyticsFlash::REORDERED_HOOK, CartAdditions::since($cart, $before));
        }
        $result->announce();
    }

    private function visitor(): string
    {
        $session = defined('COOKIEHASH') ? $_COOKIE[self::SESSION_COOKIE . COOKIEHASH] ?? '' : '';

        return is_user_logged_in() ? (string) get_current_user_id() : (is_string($session) ? $session : '');
    }

    private function isRepeatedClick(int $orderId): bool
    {
        $visitor = $this->visitor();

        return $visitor !== '' && FixedWindowLimiter::tooManyRequests(RateLimitScope::ReorderClick, $visitor . '#' . $orderId);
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
}
