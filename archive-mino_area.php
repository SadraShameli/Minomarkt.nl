<?php

use App\Helpers\ServiceAreaContext;
use Timber\Timber;

defined('ABSPATH') || exit;

$context = Timber::context();
$context['hub'] = ServiceAreaContext::hub();

Timber::render(['archive-mino_area.twig'], $context);
