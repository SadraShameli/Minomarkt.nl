<?php

declare(strict_types=1);

use App\Helpers\BundleContext;
use App\ThirdParty\Bundle\Bundle;
use Timber\Timber;

$bundles = [];
while (have_posts()) {
    the_post();
    $bundle = Bundle::find((int) get_the_ID());
    if ($bundle !== null) {
        $bundles[] = BundleContext::build($bundle);
    }
}
wp_reset_postdata();

if ($bundles === []) {
    Timber::render('components/facet-overview-empty.twig', [
        'title' => __('Geen pakketten gevonden', 'minomarkt'),
        'text' => __('Probeer een ander zoekwoord of zet een filter uit.', 'minomarkt'),
    ]);
} else {
    Timber::render('components/bundle-grid.twig', ['bundles' => $bundles, 'besideFilters' => true]);
}
