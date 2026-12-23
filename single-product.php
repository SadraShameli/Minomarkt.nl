<?php

declare(strict_types=1);

use App\Pages\ProductPageContext;
use Timber\Timber;

defined('ABSPATH') || exit;

$context = Timber::context();
$product = wc_get_product(get_the_ID() ?: 0);

if (!$product instanceof WC_Product) {
    require __DIR__ . '/single.php';

    return;
}

if (post_password_required($context['post']->ID)) {
    Timber::render('password.twig', $context);
} else {
    $context['productPage'] = ProductPageContext::build($product);
    Timber::render(['single/single-product.twig'], $context);
}
