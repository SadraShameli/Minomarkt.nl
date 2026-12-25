<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Customer\Address;
use App\Customer\Customer;
use App\Order\Order;
use App\Order\PaymentOutcome;
use App\ThirdParty\Checkout\CheckoutView;
use App\ThirdParty\Checkout\OrderPayGuard;

final class CheckoutContext
{
    private const ORDER_DETAILS_PRIORITY = 10;

    public static function build(): CheckoutPage
    {
        $view = CheckoutView::current();
        $url = (string) wc_get_checkout_url();

        return match ($view) {
            CheckoutView::Form => self::form($url),
            CheckoutView::Pay => self::payPage($url),
            CheckoutView::Received => new CheckoutPage($view, $url, thanks: self::thanks()),
            CheckoutView::Empty => new CheckoutPage($view, $url),
        };
    }

    private static function thanks(): ?OrderThanks
    {
        $queryVars = WC()->query ? WC()->query->get_query_vars() : [];
        $orderId = absint(apply_filters('woocommerce_thankyou_order_id', absint(get_query_var($queryVars['order-received'] ?? 'order-received'))));
        $rawKey = $_GET['key'] ?? '';
        $orderKey = (string) apply_filters('woocommerce_thankyou_order_key', wc_clean(wp_unslash(is_string($rawKey) ? $rawKey : '')));
        $order = $orderId > 0 ? wc_get_order($orderId) : false;
        if (!$order instanceof \WC_Order || !Order::from($order)->isViewableBy($orderKey, get_current_user_id())) {
            return null;
        }

        $outcome = PaymentOutcome::fromOrder($order);

        return OrderThanks::of($order, $outcome, $outcome->firesConversionHooks() ? self::captureThankYouHooks($order) : '');
    }

    private static function form(string $url): CheckoutPage
    {
        $checkout = WC()->checkout();
        $orderButtonText = (string) apply_filters(
            'woocommerce_order_button_text',
            __('Plaats bestelling', 'minomarkt'),
        );

        ob_start();
        do_action('woocommerce_checkout_billing');
        $billingHtml = (string) ob_get_clean();

        ob_start();
        do_action('woocommerce_before_order_notes', $checkout);

        foreach ($checkout->get_checkout_fields('order') as $key => $field) {
            woocommerce_form_field($key, $field, $checkout->get_value($key));
        }

        do_action('woocommerce_after_order_notes', $checkout);
        $pickupHtml = (string) ob_get_clean();

        ob_start();
        wc_get_template('checkout/payment.php', [
            'checkout' => $checkout,
            'order_button_text' => $orderButtonText,
        ]);
        $paymentHtml = (string) ob_get_clean();

        $savedAddresses = self::savedAddresses($checkout);

        return new CheckoutPage(
            CheckoutView::Form,
            $url,
            cart: CartContext::build(),
            billingHtml: $billingHtml,
            pickupHtml: $pickupHtml,
            paymentHtml: $paymentHtml,
            savedAddresses: $savedAddresses,
            savedAddressSelected: array_any($savedAddresses, static fn (SavedAddress $saved): bool => $saved->isSelected),
        );
    }

    /**
     * @return list<SavedAddress>
     */
    private static function savedAddresses(\WC_Checkout $checkout): array
    {
        $entered = self::enteredAddress($checkout);
        $isFound = false;
        $saved = [];
        foreach (self::addresses() as $address) {
            $isSelected = !$isFound && self::comparable($address) === $entered;
            $isFound = $isFound || $isSelected;
            $saved[] = new SavedAddress($address, $isSelected);
        }

        return $saved;
    }

    /**
     * @return list<Address>
     */
    private static function addresses(): array
    {
        $customer = Customer::current();
        if ($customer === null || !OptionsRepository::instance()->pickup()->showSavedAddresses()) {
            return [];
        }

        $addresses = array_values($customer->addressBook());
        usort($addresses, static fn (Address $a, Address $b): int => $b->isDefault <=> $a->isDefault);
        if (!$customer->hasBillingAddress()) {
            return $addresses;
        }

        $hasDefault = array_any($addresses, static fn (Address $address): bool => $address->isDefault);

        return [$customer->billingAddress()->toAddress('wc-default', '', !$hasDefault), ...$addresses];
    }

    /**
     * @return list<string>
     */
    private static function enteredAddress(\WC_Checkout $checkout): array
    {
        return array_map(
            static fn (string $field): string => self::normalizeAddressValue($checkout->get_value('billing_' . $field)),
            ['first_name', 'last_name', 'company', 'address_1', 'address_2', 'city', 'postcode', 'phone'],
        );
    }

    /**
     * @return list<string>
     */
    private static function comparable(Address $address): array
    {
        return array_map(
            self::normalizeAddressValue(...),
            [$address->firstName, $address->lastName, $address->company, $address->address1, $address->address2, $address->city, $address->postcode, $address->phone],
        );
    }

    private static function normalizeAddressValue(mixed $value): string
    {
        return is_scalar($value) ? strtolower((string) preg_replace('/\s+/', '', (string) $value)) : '';
    }

    private static function payPage(string $url): CheckoutPage
    {
        $html = self::captureOrderPay();
        $hasPayForm = str_contains($html, '<form');

        return new CheckoutPage(CheckoutView::Pay, $url, orderPayHtml: $html, hasPayForm: $hasPayForm, payTitle: self::payTitle($hasPayForm));
    }

    private static function payTitle(bool $hasPayForm): string
    {
        $order = $hasPayForm ? CheckoutView::orderToPay() : null;

        return $order === null || OrderPayGuard::canPayAgain($order)
            ? __('Betaling afronden', 'minomarkt')
            : CustomerOrderStatus::of($order)->label;
    }

    private static function captureOrderPay(): string
    {
        ob_start();
        \WC_Shortcode_Checkout::output([]);

        return (string) ob_get_clean();
    }

    private static function captureThankYouHooks(\WC_Order $order): string
    {
        if (did_action('woocommerce_thankyou') > 0) {
            return '';
        }

        $orderId = $order->get_id();
        $detached = remove_action('woocommerce_thankyou', 'woocommerce_order_details_table', self::ORDER_DETAILS_PRIORITY);

        ob_start();
        do_action('woocommerce_before_thankyou', $orderId);
        if (!Order::from($order)->isPaid()) {
            do_action('woocommerce_thankyou_' . $order->get_payment_method(), $orderId);
        }
        do_action('woocommerce_thankyou', $orderId);
        $html = (string) ob_get_clean();

        if ($detached) {
            add_action('woocommerce_thankyou', 'woocommerce_order_details_table', self::ORDER_DETAILS_PRIORITY);
        }

        return trim($html);
    }
}
