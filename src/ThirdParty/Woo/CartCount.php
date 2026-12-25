<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;
use App\Core\WooContext;
use App\ThirdParty\Bundle\BundleReference;

final class CartCount implements Bootable
{
    public const string COOKIE = 'mino_cart_count';

    public const string HASH_COOKIE = 'woocommerce_cart_hash';

    private const string SCRIPT = __DIR__ . '/cart-count.js';

    private const int AFTER_WOOCOMMERCE = 100;

    private const int LIFETIME_SECONDS = 2 * DAY_IN_SECONDS;

    private static ?int $sent = null;

    public function boot(): void
    {
        add_action('wp', self::send(...), self::AFTER_WOOCOMMERCE);
        add_action('woocommerce_set_cart_cookies', self::write(...), 10, 0);
        add_action('woocommerce_cart_emptied', self::send(...), self::AFTER_WOOCOMMERCE, 0);
    }

    public static function of(\WC_Cart $cart): int
    {
        $dishes = 0;
        $packages = [];
        foreach ($cart->get_cart_contents() as $item) {
            $token = BundleReference::inItem($item)->token ?? '';
            if ($token === '') {
                $dishes += (int) $item['quantity'];
            } else {
                $packages[$token] = true;
            }
        }

        return $dishes + count($packages);
    }

    public static function send(): void
    {
        WooContext::cart()?->maybe_set_cart_cookies();
        self::write();
    }

    public static function script(): string
    {
        return trim((string) file_get_contents(self::SCRIPT));
    }

    private static function write(): void
    {
        $cart = WooContext::cart();
        if ($cart === null || headers_sent() || did_action('wp_loaded') === 0) {
            return;
        }

        $count = self::of($cart);
        $isNews = $count > 0 || isset($_COOKIE[self::COOKIE]) || self::$sent !== null;
        if (!$isNews || $count === self::$sent) {
            return;
        }

        self::$sent = $count;
        if ($count === 0) {
            do_action('litespeed_control_set_nocache', 'mino cart became empty');
        }

        setcookie(self::COOKIE, (string) $count, [
            'expires' => $count === 0 ? 1 : self::expiry(),
            'path' => '/',
            'secure' => is_ssl(),
            'httponly' => false,
            'samesite' => 'Lax',
        ]);
    }

    private static function expiry(): int
    {
        $session = WooContext::session();
        $cookie = $session instanceof \WC_Session_Handler ? $session->get_session_cookie() : false;

        return is_array($cookie) ? (int) $cookie[1] : time() + self::LIFETIME_SECONDS;
    }
}
