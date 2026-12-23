<?php

use App\Core\StorefrontPage;
use App\Legal\LegalContext;
use App\Pages\PageView;
use App\ThirdParty\Checkout\CheckoutView;
use Timber\Timber;

$context = Timber::context();
$templates = [
    'page-' . $context['post']->post_name . '.twig',
    'page.twig',
];

if (post_password_required($context['post']->ID)) {
    Timber::render('password.twig', $context);
} elseif (StorefrontPage::Legal->isPresent()) {
    $context['legal'] = LegalContext::build($context['post']->content());
    Timber::render('legal/page.twig', $context);
} elseif (StorefrontPage::Account->isPresent()) {
    Timber::render('woocommerce/myaccount/page.twig', $context);
} elseif (StorefrontPage::Checkout->isPresent()) {
    $context['checkoutView'] = CheckoutView::current();
    Timber::render('checkout/page.twig', $context);
} else {
    $page = get_post();
    $view = PageView::current();
    if ($view !== null && $page instanceof WP_Post) {
        $context['page'] = $view->context($page);
        array_unshift($templates, $view->template());
    }
    Timber::render($templates, $context);
}
