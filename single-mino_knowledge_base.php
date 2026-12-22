<?php

use App\Helpers\ArticleContext;
use Timber\Timber;

defined('ABSPATH') || exit;

$context = Timber::context();
$post = get_post();

if (!$post instanceof WP_Post) {
    Timber::render(['single.twig'], $context);

    return;
}

$context['article'] = ArticleContext::build($post, (string) $context['post']->content());

if (post_password_required($post->ID)) {
    Timber::render('password.twig', $context);
} else {
    Timber::render('article/page.twig', $context);
}
