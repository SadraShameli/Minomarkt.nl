<?php

declare(strict_types=1);

use App\Helpers\BundleArchiveContext;
use Timber\Timber;

defined('ABSPATH') || exit;

$context = Timber::context();
$context['hub'] = BundleArchiveContext::build();

Timber::render(['archive-mino_bundle.twig'], $context);
