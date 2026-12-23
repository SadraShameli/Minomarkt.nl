<?php

declare(strict_types=1);

use App\Pages\SearchContext;
use App\Search\SearchRequest;
use Timber\Timber;

$context = Timber::context();
$context['page'] = SearchContext::build(SearchRequest::keyword());

Timber::render('search.twig', $context);
