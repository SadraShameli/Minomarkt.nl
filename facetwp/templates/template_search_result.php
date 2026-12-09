<?php

declare(strict_types=1);

use App\Helpers\SearchResultsContext;
use Timber\Timber;

$posts = [];
while (have_posts()) {
    the_post();
    $post = get_post();
    if ($post instanceof \WP_Post) {
        $posts[] = $post;
    }
}
wp_reset_postdata();

if ($posts === []) {
    Timber::render('components/facet-overview-empty.twig', [
        'title' => __('Geen resultaten gevonden', 'minomarkt'),
        'text' => __('Probeer een ander zoekwoord of zet een filter uit.', 'minomarkt'),
    ]);
} else {
    Timber::render('components/search-results.twig', ['sections' => SearchResultsContext::sections($posts)]);
}
