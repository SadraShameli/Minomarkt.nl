<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class ClosedOrderRoutes implements Bootable
{
    private const string CLOSED_ROUTES = '#^/wc/store(?:/v\d+)?/(?:checkout|cart/(?:apply-coupon|remove-coupon|coupons))(?:/|$)#';

    private const array COUPON_ACTIONS = ['wc_ajax_apply_coupon', 'wp_ajax_woocommerce_apply_coupon', 'wp_ajax_nopriv_woocommerce_apply_coupon'];

    private const string COUPON_FIELD = 'apply_coupon';

    private const string CHECKOUT_LINK = 'checkout-link';

    private const int BEFORE_CART_FORM = 19;

    private const int BEFORE_CHECKOUT_LINK = 9;

    public function boot(): void
    {
        add_filter('rest_endpoints', [$this, 'withoutClosedRoutes']);
        add_action('init', [$this, 'closeCouponActions']);
        add_action('wp_loaded', [$this, 'ignoreCouponField'], self::BEFORE_CART_FORM);
        add_action('template_redirect', [$this, 'limitCouponLinks'], self::BEFORE_CHECKOUT_LINK);
    }

    /**
     * @param array<string, mixed> $endpoints
     * @return array<string, mixed>
     */
    public function withoutClosedRoutes(array $endpoints): array
    {
        return array_filter($endpoints, static fn (string $route): bool => preg_match(self::CLOSED_ROUTES, $route) !== 1, ARRAY_FILTER_USE_KEY);
    }

    public function closeCouponActions(): void
    {
        foreach (self::COUPON_ACTIONS as $action) {
            remove_action($action, [\WC_AJAX::class, 'apply_coupon']);
        }
    }

    public function ignoreCouponField(): void
    {
        unset($_POST[self::COUPON_FIELD], $_REQUEST[self::COUPON_FIELD]);
    }

    public function limitCouponLinks(): void
    {
        if (
            isset($_GET['coupon'])
            && get_query_var(self::CHECKOUT_LINK)
            && FixedWindowLimiter::tooManyRequests(RateLimitScope::AjaxCoupon, ClientAddress::forRateLimiting())
        ) {
            unset($_GET['coupon']);
        }
    }
}
