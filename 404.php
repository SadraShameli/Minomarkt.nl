<?php

use App\Missing\MissingContext;
use Timber\Timber;

$context = Timber::context();
$context['missing'] = MissingContext::build();
$templates = ['404.twig'];

Timber::render($templates, $context);
