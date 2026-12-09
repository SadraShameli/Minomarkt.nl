<?php

defined('ABSPATH') || exit;

use Timber\Timber;

$reset_url = add_query_arg(
    ['key' => $reset_key, 'id' => $user_id, 'login' => rawurlencode($user_login)],
    wc_get_endpoint_url('lost-password', '', wc_get_page_permalink('myaccount')),
);

do_action('woocommerce_email_header', $email_heading, $email);
echo (string) Timber::compile('emails/customer-reset-password.twig', [
    'user_login'         => $user_login,
    'blogname'           => $blogname,
    'reset_url'          => esc_url($reset_url),
    'additional_content' => $additional_content ?? '',
]);
do_action('woocommerce_email_footer', $email);
