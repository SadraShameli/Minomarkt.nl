<?php

defined('ABSPATH') || exit;

use Timber\Timber;

ob_start();
do_action('woocommerce_email_order_details', $order, $sent_to_admin, false, $email);
$order_details = ob_get_clean();
ob_start();
do_action('woocommerce_email_order_meta', $order, $sent_to_admin, false, $email);
$order_meta = ob_get_clean();
ob_start();
do_action('woocommerce_email_customer_details', $order, $sent_to_admin, false, $email);
$customer_details = ob_get_clean();

do_action('woocommerce_email_header', $email_heading, $email);
echo (string) Timber::compile('emails/customer-failed-order.twig', [
    'first_name'       => $order->get_billing_first_name() ?: __('daar', 'minomarkt'),
    'pay_url'          => $order->get_checkout_payment_url(),
    'order_details'    => $order_details,
    'order_meta'       => $order_meta,
    'customer_details' => $customer_details,
    'additional_content' => $additional_content ?? '',
]);
do_action('woocommerce_email_footer', $email);
