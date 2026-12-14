<?php

declare(strict_types=1);

use App\Helpers\ProductCardContext;
use App\ThirdParty\Analytics\ItemListName;
use App\ThirdParty\Facet\ProductOverviewSettingsResolver;
use Timber\Timber;

$overviewSettings = ProductOverviewSettingsResolver::current();
$cards = [];
while (have_posts()) {
    the_post();
    $post = get_post();
    if ($post instanceof \WP_Post) {
        $cards[] = ProductCardContext::build($post, $overviewSettings);
    }
}
wp_reset_postdata();

if ($cards === []) {
    Timber::render('components/facet-overview-empty.twig', [
        'title' => __('Geen producten gevonden', 'minomarkt'),
        'text' => __('Probeer minder filters of bekijk een andere categorie.', 'minomarkt'),
    ]);
} else {
    Timber::render('components/product-grid.twig', ['cards' => $cards, 'listName' => ItemListName::Catalogue->value]);
}
