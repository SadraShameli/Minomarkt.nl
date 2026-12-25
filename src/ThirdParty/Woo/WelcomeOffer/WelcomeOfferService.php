<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\WelcomeOffer;

use App\Core\Bootable;
use App\Core\WooContext;
use App\Order\OrderQuery;
use App\ThirdParty\Notifications\Sms\PhoneNumber;
use App\ThirdParty\Woo\CouponMinimum;

final class WelcomeOfferService implements Bootable
{
    private const string SESSION_KEY = 'mino_welcome_offer';

    private const int GUARD_PRIORITY = 20;

    private const int AFTER_TOTALS = 30;

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'rememberOnLandingPage'], 5);
        add_action('template_redirect', [$this, 'applyRemembered'], 20);
        add_action('woocommerce_add_to_cart', [$this, 'applyRemembered'], self::AFTER_TOTALS);
        add_action('woocommerce_check_cart_items', [$this, 'applyWhileShopping'], self::AFTER_TOTALS);
        add_action('woocommerce_removed_coupon', [$this, 'rememberBelowMinimum']);
        add_action('woocommerce_after_checkout_validation', [$this, 'guardFirstOrder'], self::GUARD_PRIORITY, 2);
        add_action('woocommerce_before_pay_action', [$this, 'guardLaterPayment'], self::GUARD_PRIORITY);
        add_action('woocommerce_checkout_order_processed', [$this, 'forget']);
        add_filter('wp_speculation_rules_href_exclude_paths', [$this, 'excludeLandingPage']);
    }

    /**
     * @param array<string> $paths
     * @return list<string>
     */
    public function excludeLandingPage(array $paths): array
    {
        $landingPageId = WelcomeOfferRepository::current()->landingPageId ?? 0;
        $address = $landingPageId > 0 ? get_permalink($landingPageId) : false;

        return is_string($address) ? [...array_values($paths), (string) wp_parse_url($address, PHP_URL_PATH) . '*'] : array_values($paths);
    }

    public function rememberOnLandingPage(): void
    {
        $offer = WelcomeOfferRepository::current();
        if ($offer === null || $offer->landingPageId <= 0 || !is_page($offer->landingPageId)) {
            return;
        }

        nocache_headers();
        do_action('litespeed_control_set_nocache', 'mino welcome offer landing page');

        $session = WooContext::session();
        if ($session === null) {
            error_log('[Mino WelcomeOffer] WooCommerce session unavailable; welcome offer not remembered');

            return;
        }

        if ($session instanceof \WC_Session_Handler) {
            $session->set_customer_session_cookie(true);
        } else {
            error_log('[Mino WelcomeOffer] Session handler cannot set a guest cookie; offer is kept for this request only');
        }

        $session->set(self::SESSION_KEY, $offer->code);
    }

    public function applyRemembered(): void
    {
        $session = WooContext::session();
        $cart = function_exists('WC') ? WC()->cart : null;
        if ($session === null || !$cart instanceof \WC_Cart || $cart->is_empty()) {
            return;
        }

        $code = $session->get(self::SESSION_KEY);
        if (!is_string($code) || $code === '') {
            return;
        }

        $offer = WelcomeOfferRepository::current();
        if ($offer === null || $offer->code !== $code || $cart->has_discount($code)) {
            $session->set(self::SESSION_KEY, null);

            return;
        }

        if ($cart->get_applied_coupons() !== [] || is_wp_error((new \WC_Discounts($cart))->is_coupon_valid(new \WC_Coupon($code)))) {
            return;
        }

        $session->set(self::SESSION_KEY, null);
        if (!$cart->apply_coupon($code)) {
            error_log(sprintf('[Mino WelcomeOffer] Remembered coupon "%s" could not be applied to the cart', $code));
        }
    }

    public function applyWhileShopping(): void
    {
        if (did_action('woocommerce_before_checkout_process') === 0) {
            $this->applyRemembered();
        }
    }

    public function forget(): void
    {
        WooContext::session()?->set(self::SESSION_KEY, null);
    }

    public function rememberBelowMinimum(string $code): void
    {
        $offer = WelcomeOfferRepository::current();
        if ($offer !== null && wc_is_same_coupon($offer->code, $code) && CouponMinimum::isMissedBy(WooContext::cart(), new \WC_Coupon($code))) {
            WooContext::session()?->set(self::SESSION_KEY, $offer->code);
        }
    }

    public function guardLaterPayment(\WC_Order $order): void
    {
        $offer = WelcomeOfferRepository::current();
        if ($offer === null || !in_array(wc_format_coupon_code($offer->code), array_map(wc_format_coupon_code(...), $order->get_coupon_codes()), true)) {
            return;
        }

        $paid = OrderQuery::idsOfPerson(
            $order->get_billing_email(),
            $order->get_customer_id(),
            PhoneNumber::fromInput($order->get_billing_phone()),
            OrderQuery::paidStatuses(),
        );
        if (array_diff($paid, [$order->get_id()]) !== []) {
            wc_add_notice(__('De welkomstkorting geldt alleen voor je eerste online bestelling. Plaats deze bestelling opnieuw zonder de korting.', 'minomarkt'), 'error');
        }
    }

    /**
     * @param array<string, mixed> $data
     */
    public function guardFirstOrder(array $data, \WP_Error $errors): void
    {
        $offer = WelcomeOfferRepository::current();
        $cart = function_exists('WC') ? WC()->cart : null;
        if ($offer === null || !$cart instanceof \WC_Cart || !$cart->has_discount($offer->code)) {
            return;
        }

        $email = is_string($data['billing_email'] ?? null) ? sanitize_email($data['billing_email']) : '';
        $phone = is_string($data['billing_phone'] ?? null) ? PhoneNumber::fromInput($data['billing_phone']) : null;
        if (!$offer->isUsedBy($email, get_current_user_id(), $phone)) {
            return;
        }

        $cart->remove_coupon($offer->code);
        $errors->add(
            'mino_welcome_offer_not_first_order',
            __('De welkomstkorting geldt alleen voor je eerste online bestelling. We hebben de code verwijderd; controleer het nieuwe totaal en bestel opnieuw.', 'minomarkt'),
        );
    }
}
