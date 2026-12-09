<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\WelcomeOffer;

use App\Core\Bootable;
use App\Core\WooContext;
use App\Order\OrderQuery;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final class WelcomeOfferService implements Bootable
{
    private const string SESSION_KEY = 'mino_welcome_offer';

    private const int GUARD_PRIORITY = 20;

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'rememberOnLandingPage'], 5);
        add_action('template_redirect', [$this, 'applyRemembered'], 20);
        add_action('woocommerce_add_to_cart', [$this, 'applyRemembered'], 20);
        add_action('woocommerce_after_checkout_validation', [$this, 'guardFirstOrder'], self::GUARD_PRIORITY, 2);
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

        if (is_wp_error((new \WC_Discounts($cart))->is_coupon_valid(new \WC_Coupon($code)))) {
            return;
        }

        $session->set(self::SESSION_KEY, null);
        if (!$cart->apply_coupon($code)) {
            error_log(sprintf('[Mino WelcomeOffer] Remembered coupon "%s" could not be applied to the cart', $code));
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
        if (!OrderQuery::hasPaidOrder($email, get_current_user_id(), $phone)) {
            return;
        }

        $cart->remove_coupon($offer->code);
        $errors->add(
            'mino_welcome_offer_not_first_order',
            __('De welkomstkorting geldt alleen voor je eerste online bestelling. We hebben de code verwijderd; controleer het nieuwe totaal en bestel opnieuw.', 'minomarkt'),
        );
    }
}
