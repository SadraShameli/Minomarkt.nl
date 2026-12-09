<?php

defined('ABSPATH') || exit;

use Timber\Timber;

do_action('woocommerce_email_header', $email_heading, $email);
echo (string) Timber::compile('emails/customer-new-account.twig', [
    'user_login'         => $user_login,
    'blogname'           => $blogname,
    'set_password_url'   => ($password_generated && !empty($set_password_url)) ? esc_url($set_password_url) : '',
    'myaccount_url'      => esc_url(wc_get_page_permalink('myaccount')),
    'additional_content' => $additional_content ?? '',
]);
do_action('woocommerce_email_footer', $email);
