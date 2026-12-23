<?php

declare(strict_types=1);

use App\Pages\PlainPageContext;
use Timber\Timber;

$context = Timber::context();
$context['page'] = PlainPageContext::ofPlugin((string) ob_get_clean());

Timber::render('plain/page.twig', $context);
