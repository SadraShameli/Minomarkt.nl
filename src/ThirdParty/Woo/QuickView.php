<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Http\AbstractAjaxHandler;
use App\Core\Http\ClientAddress;
use App\Core\Http\PostRequest;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Product\Product;
use Timber\Timber;

final class QuickView extends AbstractAjaxHandler
{
    public function boot(): void
    {
        add_action('wp_ajax_mino_quick_view', [$this, 'handle']);
        add_action('wp_ajax_nopriv_mino_quick_view', [$this, 'handle']);
    }

    public function handle(): void
    {
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::ProductOptions, ClientAddress::forRateLimiting())) {
            $this->fail('rate_limited', 429);
        }

        $product = Product::published(PostRequest::absInt('product_id'));
        if ($product === null) {
            $this->fail('not_found', 404);
        }

        $html = (string) Timber::compile('components/quick-view-content.twig', (new QuickViewProduct($product->wc()))->context());

        wp_send_json(['ok' => true, 'html' => $html]);
    }
}
