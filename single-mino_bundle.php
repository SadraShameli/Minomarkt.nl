<?php

declare(strict_types=1);

use App\Core\Cache\EdgeCacheTag;
use App\Helpers\BundleSingleContext;
use App\ThirdParty\Bundle\Bundle;
use Timber\Timber;

defined('ABSPATH') || exit;

$context = Timber::context();

$postId = get_the_ID() ?: 0;
$bundle = Bundle::find($postId);

if ($bundle === null) {
    require __DIR__ . '/single.php';

    return;
}

EdgeCacheTag::Bundles->tag();
$context['bundlePage'] = BundleSingleContext::build($bundle);

if (post_password_required($context['post']->ID)) {
    Timber::render('password.twig', $context);
} else {
    if ($context['bundlePage']['configuration'] !== null) {
        $context['buyFormUntil'] = EdgeCacheTag::tagBuyForm();
    }
    Timber::render(['single/single-mino_bundle.twig'], $context);
}
