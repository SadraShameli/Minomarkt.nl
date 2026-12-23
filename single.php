<?php

declare(strict_types=1);

use App\Pages\PlainPageContext;
use Timber\Timber;

$context = Timber::context();
$post = get_post();

if (!$post instanceof WP_Post || post_password_required($post)) {
    Timber::render('password.twig', $context);
} else {
    $context['page'] = PlainPageContext::build($post, (string) $context['post']->content());
    Timber::render('plain/page.twig', $context);
}
