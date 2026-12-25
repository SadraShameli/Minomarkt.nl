<?php

declare(strict_types=1);

namespace App\Helpers;

final class PaymentContext
{
    /**
     * @return array{
     *     needsPayment: bool,
     *     gateways: array<int, array{id: string, title: string, iconHtml: string, chosen: bool, orderButtonText: string, descriptionHtml: string, fieldsHtml: string}>,
     *     afterPaymentHtml: string,
     *     beforeSubmitHtml: string,
     *     afterSubmitHtml: string,
     *     orderButtonText: string,
     *     chosenButtonText: string,
     *     nonceField: string,
     *     totalHtml: string,
     *     emptyMessage: string
     * }
     */
    public static function build(string $orderButtonText = ''): array
    {
        if ($orderButtonText === '') {
            $orderButtonText = (string) apply_filters(
                'woocommerce_order_button_text',
                __('Plaats bestelling', 'minomarkt'),
            );
        }

        $cart = function_exists('WC') ? WC()->cart : null;
        $needsPayment = $cart instanceof \WC_Cart ? $cart->needs_payment() : true;

        $gateways = [];
        $paymentGatewaysObj = function_exists('WC') ? WC()->payment_gateways() : null;
        if ($needsPayment && $paymentGatewaysObj instanceof \WC_Payment_Gateways) {
            $available = $paymentGatewaysObj->get_available_payment_gateways();
            $paymentGatewaysObj->set_current_gateway($available);
            $gateways = self::gatewayViews($available);
        }

        ob_start();
        do_action('woocommerce_review_order_after_payment');
        $afterPaymentHtml = (string) ob_get_clean();

        ob_start();
        do_action('woocommerce_review_order_before_submit');
        $beforeSubmitHtml = (string) ob_get_clean();

        ob_start();
        do_action('woocommerce_review_order_after_submit');
        $afterSubmitHtml = (string) ob_get_clean();

        $nonceField = (string) wp_nonce_field(
            'woocommerce-process_checkout',
            'woocommerce-process-checkout-nonce',
            true,
            false,
        );

        return [
            'needsPayment' => $needsPayment,
            'gateways' => $gateways,
            'afterPaymentHtml' => $afterPaymentHtml,
            'beforeSubmitHtml' => $beforeSubmitHtml,
            'afterSubmitHtml' => $afterSubmitHtml,
            'orderButtonText' => $orderButtonText,
            'chosenButtonText' => $orderButtonText,
            'nonceField' => $nonceField,
            'totalHtml' => $cart instanceof \WC_Cart ? (string) $cart->get_total() : '',
            'emptyMessage' => self::emptyMessage(),
        ];
    }

    /**
     * @param array<string, \WC_Payment_Gateway> $gateways
     * @return array{
     *     needsPayment: bool,
     *     gateways: array<int, array{id: string, title: string, iconHtml: string, chosen: bool, orderButtonText: string, descriptionHtml: string, fieldsHtml: string}>,
     *     afterPaymentHtml: string,
     *     beforeSubmitHtml: string,
     *     afterSubmitHtml: string,
     *     orderButtonText: string,
     *     chosenButtonText: string,
     *     nonceField: string,
     *     totalHtml: string,
     *     emptyMessage: string
     * }
     */
    public static function forOrder(\WC_Order $order, array $gateways, string $buttonText): array
    {
        $needsPayment = $order->needs_payment();
        $views = $needsPayment ? array_map(self::confirmedAtPickup(...), self::gatewayViews($gateways)) : [];
        $chosen = array_find($views, static fn (array $view): bool => $view['chosen']);

        ob_start();
        do_action('woocommerce_pay_order_before_submit');
        $beforeSubmitHtml = (string) ob_get_clean();

        ob_start();
        do_action('woocommerce_pay_order_after_submit');
        $afterSubmitHtml = (string) ob_get_clean();

        return [
            'needsPayment' => $needsPayment,
            'gateways' => $views,
            'afterPaymentHtml' => '',
            'beforeSubmitHtml' => $beforeSubmitHtml,
            'afterSubmitHtml' => $afterSubmitHtml,
            'orderButtonText' => $buttonText,
            'chosenButtonText' => ($chosen['orderButtonText'] ?? '') !== '' ? $chosen['orderButtonText'] : $buttonText,
            'nonceField' => (string) wp_nonce_field('woocommerce-pay', 'woocommerce-pay-nonce', true, false),
            'totalHtml' => (string) $order->get_formatted_order_total(),
            'emptyMessage' => self::emptyMessage(),
        ];
    }

    /**
     * @param iterable<mixed> $gateways
     * @return array<int, array{id: string, title: string, iconHtml: string, chosen: bool, orderButtonText: string, descriptionHtml: string, fieldsHtml: string}>
     */
    private static function gatewayViews(iterable $gateways): array
    {
        $views = [];
        foreach ($gateways as $gateway) {
            if (!$gateway instanceof \WC_Payment_Gateway) {
                continue;
            }

            ob_start();
            $gateway->payment_fields();
            $fieldsHtml = (string) ob_get_clean();

            $hasFields = $gateway->has_fields();
            $views[] = [
                'id' => (string) $gateway->id,
                'title' => (string) $gateway->get_title(),
                'iconHtml' => (string) $gateway->get_icon(),
                'chosen' => (bool) $gateway->chosen,
                'orderButtonText' => (string) $gateway->order_button_text,
                'descriptionHtml' => $hasFields || self::repeatsTitle($gateway, $fieldsHtml) ? '' : trim($fieldsHtml),
                'fieldsHtml' => $hasFields ? trim($fieldsHtml) : '',
            ];
        }

        if ($views !== [] && !in_array(true, array_column($views, 'chosen'), true)) {
            $views[0]['chosen'] = true;
        }

        return $views;
    }

    private static function repeatsTitle(\WC_Payment_Gateway $gateway, string $descriptionHtml): bool
    {
        $title = preg_quote(HtmlText::plain((string) $gateway->get_title()), '/');

        return $title !== '' && preg_match('/^' . $title . '[^.!?]*[.!?]?$/iu', HtmlText::plain($descriptionHtml)) === 1;
    }

    /**
     * @param array{id: string, title: string, iconHtml: string, chosen: bool, orderButtonText: string, descriptionHtml: string, fieldsHtml: string} $view
     * @return array{id: string, title: string, iconHtml: string, chosen: bool, orderButtonText: string, descriptionHtml: string, fieldsHtml: string}
     */
    private static function confirmedAtPickup(array $view): array
    {
        return $view['id'] === \WC_Gateway_COD::ID
            ? ['orderButtonText' => __('Bestelling bevestigen', 'minomarkt')] + $view
            : $view;
    }

    private static function emptyMessage(): string
    {
        return __('Er zijn geen beschikbare betaalmethoden. Neem contact op of probeer het later opnieuw.', 'minomarkt');
    }
}
