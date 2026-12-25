<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Http\AbstractAjaxHandler;
use App\Core\Http\CartAddTiming;
use App\Core\Http\ClientAddress;
use App\Core\Http\PostRequest;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\CartResponse;
use App\Helpers\Toast;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleReference;

final class CartAjax extends AbstractAjaxHandler
{
    public function boot(): void
    {
        foreach (['get', 'add', 'update', 'remove', 'restore'] as $op) {
            add_action("wp_ajax_mino_cart_{$op}", [$this, "handle" . ucfirst($op)]);
            add_action("wp_ajax_nopriv_mino_cart_{$op}", [$this, "handle" . ucfirst($op)]);
        }

        add_action('woocommerce_before_calculate_totals', [$this, 'lockBundleQuantities']);
        add_action('wp_loaded', CartAddTiming::markWordPressReady(...), PHP_INT_MAX);
    }

    public function handleGet(): void
    {
        $this->requireCart();
        $this->respond();
    }

    public function handleAdd(): void
    {
        $timing = CartAddTiming::start();
        $this->verifyNonce();
        $this->throttle();
        $cart = $this->requireCart();

        $productId = PostRequest::absInt('product_id');
        $quantity = max(1, PostRequest::int('quantity', 1));

        if ($productId <= 0) {
            CartResponse::send(Toast::error(__('Ongeldig product.', 'minomarkt')), 400, timing: $timing);
        }

        wc_clear_notices();

        $passed = (bool) apply_filters('woocommerce_add_to_cart_validation', true, $productId, $quantity);
        $cartItemKey = $passed ? $cart->add_to_cart($productId, $quantity) : false;

        if (!is_string($cartItemKey) || $cartItemKey === '') {
            $message = self::firstErrorNotice(__('Kan dit product niet toevoegen.', 'minomarkt'));
            wc_clear_notices();
            CartResponse::send(Toast::error($message), 400, timing: $timing);
        }

        CartResponse::send(self::added($cart, $cartItemKey), addedItemKey: $cartItemKey, timing: $timing);
    }

    public function handleUpdate(): void
    {
        $this->verifyNonce();
        $this->throttle();
        $cart = $this->requireCart();

        $key = PostRequest::text('cart_item_key');
        $qty = PostRequest::int('quantity');

        if ($key === '' || !$cart->get_cart_item($key)) {
            $this->respond(Toast::error(__('Regel niet gevonden.', 'minomarkt')), 404);
        }

        if (BundleReference::inItem($cart->get_cart_item($key)) !== null) {
            $this->respond(Toast::error(__('Het aantal in een pakket ligt vast. Verwijder het pakket om het te wijzigen.', 'minomarkt')), 400);
        }

        if ($qty <= 0) {
            $cart->remove_cart_item($key);
            $this->respond();
        }

        wc_clear_notices();

        if (!(bool) apply_filters('woocommerce_update_cart_validation', true, $key, $cart->get_cart_item($key), $qty)) {
            $message = self::firstErrorNotice(__('Kan het aantal niet aanpassen.', 'minomarkt'));
            wc_clear_notices();
            $this->respond(Toast::error($message), 400);
        }

        $cart->set_quantity($key, $qty, true);

        $this->respond();
    }

    public function handleRemove(): void
    {
        $this->verifyNonce();
        $this->throttle();
        $cart = $this->requireCart();

        $key = PostRequest::text('cart_item_key');

        if ($key === '' || !(new CartRestoration($cart))->remove([$key])) {
            $this->respond(Toast::error(__('Kan deze regel niet verwijderen.', 'minomarkt')), 400);
        }

        $this->respond(Toast::removed(__('Verwijderd uit winkelmandje', 'minomarkt'), [$key]));
    }

    public function handleRestore(): void
    {
        $this->verifyNonce();
        $this->throttle();
        $cart = $this->requireCart();

        $keys = array_map(sanitize_text_field(...), array_filter(PostRequest::arr('cart_item_keys'), is_string(...)));
        $refusal = (new CartRestoration($cart))->restore(array_values($keys), PostRequest::text('before_key'));

        if ($refusal !== null) {
            $this->respond(Toast::error($refusal), 400);
        }

        $restoredKey = array_values($keys)[0] ?? null;

        CartResponse::send(self::added($cart, $restoredKey), addedItemKey: $restoredKey);
    }

    private static function added(\WC_Cart $cart, ?string $key): Toast
    {
        $product = $key === null ? null : ($cart->get_cart_item($key)['data'] ?? null);
        $message = $product instanceof \WC_Product
            ? sprintf(__('%s toegevoegd aan winkelmandje', 'minomarkt'), wp_strip_all_tags($product->get_name()))
            : __('Toegevoegd aan winkelmandje', 'minomarkt');

        return Toast::success($message, wc_get_cart_url());
    }

    public function lockBundleQuantities(\WC_Cart $cart): void
    {
        if (is_admin() && !wp_doing_ajax()) {
            return;
        }

        $bundleIds = [];
        $lines = [];

        foreach ($cart->get_cart() as $key => $values) {
            $bundle = BundleReference::inItem($values);
            if ($bundle === null || $bundle->token === '') {
                continue;
            }

            $bundleIds[$bundle->token] ??= $bundle->id;
            $lines[$bundle->token][(int) ($values['product_id'] ?? 0)][(string) $key] = (int) $values['quantity'];
        }

        foreach ($bundleIds as $token => $bundleId) {
            $bundle = Bundle::find($bundleId);
            if ($bundle === null) {
                continue;
            }

            $expected = [];
            foreach ($bundle->items as $item) {
                $expected[$item->productId][] = $item->quantity;
            }

            foreach ($lines[$token] as $productId => $quantities) {
                $targets = $expected[$productId] ?? [];
                if (count($targets) !== count($quantities)) {
                    continue;
                }

                foreach (array_keys($quantities) as $index => $key) {
                    if ($quantities[$key] !== $targets[$index]) {
                        $cart->set_quantity((string) $key, $targets[$index], false);
                    }
                }
            }
        }
    }

    private function throttle(): void
    {
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::AjaxCart, ClientAddress::forRateLimiting())) {
            $this->respond(Toast::error(RateLimitScope::AjaxCart->message()), 429);
        }
    }

    private function respond(?Toast $toast = null, int $status = 200): never
    {
        CartResponse::send($toast, $status);
    }
}
