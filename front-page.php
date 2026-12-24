<?php

declare(strict_types=1);

use App\Homepage\HomeContext;
use Timber\Timber;

$context = Timber::context();
$page = get_post((int) get_option('page_on_front'));

if (post_password_required($context['post']->ID)) {
    Timber::render('password.twig', $context);
} else {
    $context['home'] = $page instanceof \WP_Post ? HomeContext::build($page) : null;
    Timber::render('front-page.twig', $context);
}
