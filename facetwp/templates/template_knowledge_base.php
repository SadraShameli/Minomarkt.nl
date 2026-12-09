<?php

declare(strict_types=1);

use App\Helpers\ArticleContext;
use Timber\Timber;

$cards = [];
while (have_posts()) {
    the_post();
    $post = get_post();
    if ($post instanceof \WP_Post) {
        $cards[] = ArticleContext::card($post);
    }
}
wp_reset_postdata();

if ($cards === []) {
    Timber::render('components/facet-overview-empty.twig', [
        'title' => __('Geen artikelen gevonden', 'minomarkt'),
        'text' => __('Probeer een ander zoekwoord of zet een filter uit.', 'minomarkt'),
    ]);
} else {
    Timber::render('components/article-grid.twig', ['cards' => $cards, 'besideFilters' => true]);
}
