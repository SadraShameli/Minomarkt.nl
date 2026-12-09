<?php

use Timber\Timber;

defined('ABSPATH') || exit;

$overviewPage = get_field('product_overview_page', 'option');

if (!$overviewPage instanceof WP_Post) {
    wc_get_template('archive-product.php');
    return;
}

$context = Timber::context();
$context['post'] = Timber::get_post($overviewPage->ID);

Timber::render(
    [
        'page-' . $overviewPage->post_name . '.twig',
        'page.twig',
    ],
    $context,
);
