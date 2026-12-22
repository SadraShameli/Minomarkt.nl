<?php

use App\Core\StorefrontPage;
use App\Legal\LegalContext;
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
} else {
    Timber::render($templates, $context);
}
