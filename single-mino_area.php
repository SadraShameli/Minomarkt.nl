<?php

use App\Helpers\ServiceAreaContext;
use App\ServiceArea\ServiceAreaDirectory;
use Timber\Timber;

defined('ABSPATH') || exit;

$context = Timber::context();

$area = ServiceAreaDirectory::find(get_the_ID() ?: 0);

if ($area === null) {
    Timber::render(['single.twig'], $context);

    return;
}

$context['area'] = ServiceAreaContext::build($area);

if (post_password_required($context['post']->ID)) {
    Timber::render('password.twig', $context);
} else {
    Timber::render(['single/single-mino_area.twig'], $context);
}
