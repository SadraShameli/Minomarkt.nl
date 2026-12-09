<?php

declare(strict_types=1);

namespace App\Core\Http;

use App\Core\Bootable;
use App\Core\WooContext;

abstract class AbstractAjaxHandler implements Bootable
{
    protected function verifyNonce(): void
    {
        $nonce = PostRequest::text('_wpnonce');

        if (!wp_verify_nonce($nonce, 'wp_rest')) {
            $this->fail('invalid_nonce', 403);
        }
    }

    protected function requireCart(): \WC_Cart
    {
        $cart = WooContext::cart();
        if ($cart === null) {
            $this->fail('cart_unavailable', 503);
        }

        return $cart;
    }

    protected function fail(string $error, int $status): never
    {
        wp_send_json(['ok' => false, 'error' => $error], $status);
    }

    protected static function firstErrorNotice(string $fallback): string
    {
        $notices = wc_get_notices('error');
        $message = html_entity_decode(wp_strip_all_tags((string) ($notices[0]['notice'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return $message !== '' ? $message : $fallback;
    }
}
