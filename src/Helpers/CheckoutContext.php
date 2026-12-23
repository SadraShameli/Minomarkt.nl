<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Customer\Customer;
use App\Order\Order;
use App\Order\PaymentOutcome;
use App\ThirdParty\Account\Sections\AddressSection;
use App\ThirdParty\Checkout\CheckoutView;

final class CheckoutContext
{
    private const ORDER_DETAILS_PRIORITY = 10;

    /**
     * @return array{
     *     view: CheckoutView,
     *     cart: array<string, mixed>,
     *     billingHtml: string,
     *     pickupHtml: string,
     *     paymentHtml: string,
     *     orderPayHtml: string,
     *     thanks: OrderThanks|null,
     *     checkoutUrl: string,
     *     savedAddresses: array<int, array<string, mixed>>,
     *     savedAddressSelected: bool,
     *     noticesHtml: string,
     * }
     */
    public static function build(): array
    {
        $view = CheckoutView::current();

        return [...self::emptyContext($view), ...match ($view) {
            CheckoutView::Form => self::form(),
            CheckoutView::Pay => ['orderPayHtml' => self::captureOrderPay()],
            CheckoutView::Received => ['thanks' => self::thanks()],
            CheckoutView::Empty => [],
        }, 'noticesHtml' => $view === CheckoutView::Pay ? '' : WcNotices::withoutEmptyWrapper(WcNotices::render())];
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

    /**
     * @return array{cart: array<string, mixed>, billingHtml: string, pickupHtml: string, paymentHtml: string, savedAddresses: array<int, array<string, mixed>>, savedAddressSelected: bool}
     */
    private static function form(): array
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

        $savedAddresses = self::markSelectedAddress(self::savedAddresses(), $checkout);

        return [
            'cart' => CartContext::build(),
            'billingHtml' => $billingHtml,
            'pickupHtml' => $pickupHtml,
            'paymentHtml' => $paymentHtml,
            'savedAddresses' => $savedAddresses,
            'savedAddressSelected' => array_any($savedAddresses, static fn (array $address): bool => $address['is_selected'] === true),
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private static function savedAddresses(): array
    {
        if (!OptionsRepository::instance()->pickup()->showSavedAddresses()) {
            return [];
        }

        $addresses = is_user_logged_in() ? AddressSection::getAddresses(get_current_user_id()) : [];
        usort($addresses, static fn (array $a, array $b): int => (int) $b['is_default'] <=> (int) $a['is_default']);

        $customer = Customer::current();
        if ($customer === null || !$customer->hasBillingAddress()) {
            return $addresses;
        }

        $hasDefault = array_any($addresses, static fn (array $address): bool => $address['is_default'] === true);

        return [$customer->billingAddress()->toAddress('wc-default', '', !$hasDefault)->toAcfRow(), ...$addresses];
    }

    /**
     * @param array<int, array<string, mixed>> $addresses
     * @return array<int, array<string, mixed>>
     */
    private static function markSelectedAddress(array $addresses, \WC_Checkout $checkout): array
    {
        $fields = ['first_name', 'last_name', 'company', 'address_1', 'address_2', 'city', 'postcode', 'phone'];

        $current = [];
        foreach ($fields as $field) {
            $current[$field] = self::normalizeAddressValue($checkout->get_value('billing_' . $field));
        }

        $hasSelection = false;
        foreach ($addresses as $index => $address) {
            $matches = !$hasSelection;
            foreach ($fields as $field) {
                if (!$matches) {
                    break;
                }
                $matches = self::normalizeAddressValue($address[$field] ?? '') === $current[$field];
            }
            $addresses[$index]['is_selected'] = $matches;
            $hasSelection = $hasSelection || $matches;
        }

        return $addresses;
    }

    private static function normalizeAddressValue(mixed $value): string
    {
        return is_scalar($value) ? strtolower((string) preg_replace('/\s+/', '', (string) $value)) : '';
    }

    /**
     * @return array{view: CheckoutView, cart: array<string, mixed>, billingHtml: string, pickupHtml: string, paymentHtml: string, orderPayHtml: string, thanks: null, checkoutUrl: string, savedAddresses: array<int, array<string, mixed>>, savedAddressSelected: bool, noticesHtml: string}
     */
    private static function emptyContext(CheckoutView $view): array
    {
        return [
            'view' => $view,
            'cart' => [],
            'billingHtml' => '',
            'pickupHtml' => '',
            'paymentHtml' => '',
            'orderPayHtml' => '',
            'thanks' => null,
            'checkoutUrl' => (string) wc_get_checkout_url(),
            'savedAddresses' => [],
            'savedAddressSelected' => false,
            'noticesHtml' => '',
        ];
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
        do_action('woocommerce_thankyou_' . $order->get_payment_method(), $orderId);
        do_action('woocommerce_thankyou', $orderId);
        $html = (string) ob_get_clean();

        if ($detached) {
            add_action('woocommerce_thankyou', 'woocommerce_order_details_table', self::ORDER_DETAILS_PRIORITY);
        }

        return trim($html);
    }
}
