<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Http\AbstractAjaxHandler;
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
        $productId = isset($_POST['product_id']) ? absint($_POST['product_id']) : 0;
        $product = wc_get_product($productId);

        if (!$product instanceof \WC_Product) {
            $this->fail('not_found', 404);
        }

        $html = (string) Timber::compile('components/quick-view-content.twig', (new QuickViewProduct($product))->context());

        wp_send_json(['ok' => true, 'html' => $html]);
    }
}
