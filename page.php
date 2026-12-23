<?php

declare(strict_types=1);

use App\Core\StorefrontPage;
use App\Legal\LegalContext;
use App\Pages\PageView;
use App\Pages\PlainPageContext;
use App\ThirdParty\Checkout\CheckoutView;
use Timber\Timber;

$context = Timber::context();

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
    if ($page instanceof WP_Post) {
        $context['page'] = $view?->context($page) ?? PlainPageContext::build($page, (string) $context['post']->content());
        Timber::render($view?->template() ?? 'plain/page.twig', $context);
    }
}
