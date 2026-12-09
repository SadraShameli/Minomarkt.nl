<?php

declare(strict_types=1);

use App\Search\SearchRequest;
use App\ThirdParty\Facet\SiteSearchFacet;
use Timber\Timber;

$context = Timber::context();
$templates = ['search.twig', 'archive.twig', 'index.twig'];

$context['facets'] = [
    'type' => SiteSearchFacet::Type->value,
    'count' => SiteSearchFacet::Count->value,
    'template' => SiteSearchFacet::TEMPLATE,
];

$keyword = SearchRequest::keyword();
$context['intro'] = $keyword !== ''
    ? sprintf(__('Resultaten voor “%s”', 'minomarkt'), $keyword)
    : __('Vind gerechten, artikelen uit de kennisbank en praktische informatie.', 'minomarkt');

Timber::render($templates, $context);
