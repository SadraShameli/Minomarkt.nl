<?php

declare(strict_types=1);

use App\Catalogue\CataloguePage;
use App\Pages\CatalogueContext;
use Timber\Timber;

defined('ABSPATH') || exit;

$blocks = CataloguePage::blocks();

if ($blocks === null) {
    include WC()->plugin_path() . '/templates/archive-product.php';
    return;
}

$context = Timber::context();
$context['page'] = CatalogueContext::build($blocks);

Timber::render('catalogue/page.twig', $context);
