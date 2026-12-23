<?php

declare(strict_types=1);

use App\Pages\PlainPageContext;
use Timber\Timber;

$context = Timber::context();
$context['page'] = PlainPageContext::ofList();

Timber::render('plain/page.twig', $context);
