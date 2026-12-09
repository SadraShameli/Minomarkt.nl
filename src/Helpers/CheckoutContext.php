<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Customer\Customer;
use App\Order\Order;
use App\Order\PaymentOutcome;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Account\Sections\AddressSection;
use App\ThirdParty\Checkout\OrderPayGuard;

final class CheckoutContext
{
    private const ORDER_DETAILS_PRIORITY = 10;

    /**
     * @return array{
     *     isEmpty: bool,
     *     isOrderReceived: bool,
     *     isOrderPay: bool,
     *     orderPayHtml: string,
     *     orderContext: array<string, mixed>|null,
     *     thankyou: array{state: string, title: string, message: string, iconName: string, payUrl: string, reorderUrl: string, refreshUrl: string}|null,
     *     cart: array<string, mixed>,
     *     billingHtml: string,
     *     pickupHtml: string,
     *     paymentHtml: string,
     *     checkoutUrl: string,
     *     savedAddresses: array<int, array<string, mixed>>,
     *     savedAddressSelected: bool,
     *     noticesHtml: string,
     *     thankyouExtensionsHtml: string,
     * }
     */
    public static function build(): array
    {
        if (!function_exists('WC')) {
            return self::emptyContext();
        }

        if (is_wc_endpoint_url('order-received')) {
            $qvMap = WC()->query ? WC()->query->get_query_vars() : [];
            $qv = 'order-received';
            if (isset($qvMap['order-received'])) {
                $qv = $qvMap['order-received'];
            }
            $orderId  = absint(apply_filters('woocommerce_thankyou_order_id', absint(get_query_var($qv))));
            $rawKey   = $_GET['key'] ?? '';
            $orderKey = (string) apply_filters('woocommerce_thankyou_order_key', wc_clean(wp_unslash(is_string($rawKey) ? $rawKey : '')));
            $order    = $orderId > 0 ? wc_get_order($orderId) : false;

            $orderContext = null;
            $thankyou = null;
            $thankyouExtensionsHtml = '';
            if ($order instanceof \WC_Order && Order::from($order)->isViewableBy($orderKey, get_current_user_id())) {
                $orderContext = OrderReceiptContext::build($order);
                $outcome = PaymentOutcome::fromOrder($order);
                $thankyou = self::thankyouState($order, $outcome);
                if ($outcome->firesConversionHooks()) {
                    $thankyouExtensionsHtml = self::captureThankYouHooks($order);
                }
            }
            return array_merge(self::emptyContext(), [
                'isEmpty'        => false,
                'isOrderReceived' => true,
                'orderContext'   => $orderContext,
                'thankyou'       => $thankyou,
                'noticesHtml'    => WcNotices::render(),
                'thankyouExtensionsHtml' => $thankyouExtensionsHtml,
            ]);
        }

        if (is_wc_endpoint_url('order-pay')) {
            return array_merge(self::emptyContext(), [
                'isEmpty'      => false,
                'isOrderPay'   => true,
                'orderPayHtml' => self::captureOrderPay(),
            ]);
        }

        $cart = WC()->cart;
        if (!$cart instanceof \WC_Cart || $cart->is_empty()) {
            return array_merge(self::emptyContext(), [
                'noticesHtml' => WcNotices::render(),
            ]);
        }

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

        $showSavedAddresses = OptionsRepository::instance()->pickup()->showSavedAddresses();
        $savedAddresses = $showSavedAddresses && is_user_logged_in()
            ? AddressSection::getAddresses(get_current_user_id())
            : [];

        usort($savedAddresses, static fn (array $a, array $b): int => (int) $b['is_default'] <=> (int) $a['is_default']);

        $customer = Customer::current();
        if ($showSavedAddresses && $customer !== null && $customer->hasBillingAddress()) {
            $hasDefault = array_filter($savedAddresses, static fn (array $a): bool => $a['is_default'] === true) !== [];
            $wcDefault = $customer->billingAddress()->toAddress('wc-default', '', !$hasDefault);
            array_unshift($savedAddresses, $wcDefault->toAcfRow());
        }

        $savedAddresses = self::markSelectedAddress($savedAddresses, $checkout);
        $savedAddressSelected = array_filter($savedAddresses, static fn (array $a): bool => $a['is_selected'] === true) !== [];

        return [
            'isEmpty'         => false,
            'isOrderReceived' => false,
            'isOrderPay'      => false,
            'orderPayHtml'    => '',
            'orderContext'    => null,
            'thankyou'        => null,
            'cart'            => CartContext::build(),
            'billingHtml'     => $billingHtml,
            'pickupHtml'      => $pickupHtml,
            'paymentHtml'     => $paymentHtml,
            'checkoutUrl'     => (string) wc_get_checkout_url(),
            'savedAddresses'  => $savedAddresses,
            'savedAddressSelected' => $savedAddressSelected,
            'noticesHtml'     => WcNotices::render(),
            'thankyouExtensionsHtml' => '',
        ];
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
     * @return array{isEmpty: bool, isOrderReceived: bool, isOrderPay: bool, orderPayHtml: string, orderContext: null, thankyou: null, cart: array<string, mixed>, billingHtml: string, pickupHtml: string, paymentHtml: string, checkoutUrl: string, savedAddresses: array<int, array<string, mixed>>, savedAddressSelected: bool, noticesHtml: string, thankyouExtensionsHtml: string}
     */
    private static function emptyContext(): array
    {
        return [
            'isEmpty'         => true,
            'isOrderReceived' => false,
            'isOrderPay'      => false,
            'orderPayHtml'    => '',
            'orderContext'    => null,
            'thankyou'        => null,
            'cart'            => CartContext::build(),
            'billingHtml'     => '',
            'pickupHtml'      => '',
            'paymentHtml'     => '',
            'checkoutUrl'     => function_exists('wc_get_checkout_url') ? (string) wc_get_checkout_url() : '',
            'savedAddresses'  => [],
            'savedAddressSelected' => false,
            'noticesHtml'     => '',
            'thankyouExtensionsHtml' => '',
        ];
    }

    /**
     * @return array{state: string, title: string, message: string, iconName: string, payUrl: string, reorderUrl: string, refreshUrl: string}
     */
    private static function thankyouState(\WC_Order $order, PaymentOutcome $outcome): array
    {
        return [
            'state'      => $outcome->value,
            'title'      => $outcome->title(),
            'message'    => $outcome->message($order->get_billing_email() !== ''),
            'iconName'   => $outcome->iconName(),
            'payUrl'     => OrderPayGuard::canPayAgain($order) ? $order->get_checkout_payment_url() : '',
            'reorderUrl' => $outcome->offersReorder() ? ReorderLink::url($order) : '',
            'refreshUrl' => $order->get_checkout_order_received_url(),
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
