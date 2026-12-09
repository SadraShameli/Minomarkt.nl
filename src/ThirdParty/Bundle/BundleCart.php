<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Core\Http\AbstractAjaxHandler;
use App\Core\Http\CartAddTiming;
use App\Core\Http\ClientAddress;
use App\Core\Http\PostRequest;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\BundleContext;
use App\Helpers\CartResponse;
use App\Helpers\Toast;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;
use Timber\Timber;

final class BundleCart extends AbstractAjaxHandler
{
    /**
     * @var array<string, BundleDiscount>
     */
    private array $feeDiscounts = [];

    public function boot(): void
    {
        add_action('wp_ajax_mino_bundle_configure', [$this, 'handleConfigure']);
        add_action('wp_ajax_nopriv_mino_bundle_configure', [$this, 'handleConfigure']);
        add_action('wp_ajax_mino_bundle_add', [$this, 'handleAdd']);
        add_action('wp_ajax_nopriv_mino_bundle_add', [$this, 'handleAdd']);
        add_action('wp_ajax_mino_bundle_remove', [$this, 'handleRemove']);
        add_action('wp_ajax_nopriv_mino_bundle_remove', [$this, 'handleRemove']);
        add_action('woocommerce_cart_calculate_fees', [$this, 'applyDiscounts']);
        add_filter('woocommerce_cart_totals_get_fees_from_cart_taxes', [$this, 'bundleFeeTaxes'], 10, 2);
    }

    public function handleConfigure(): void
    {
        $this->verifyNonce();

        $bundle = Bundle::find(PostRequest::absInt('bundle_id'));
        if ($bundle === null) {
            wp_send_json(['ok' => false, 'error' => 'not_found'], 404);
        }

        $html = (string) Timber::compile('components/bundle-configure-body.twig', BundleContext::configure($bundle));

        wp_send_json(['ok' => true, 'html' => $html]);
    }

    public function handleAdd(): void
    {
        $timing = CartAddTiming::start();
        $this->verifyNonce();
        $this->throttle();
        $cart = $this->requireCart();

        $bundle = Bundle::find(PostRequest::absInt('bundle_id'));
        if ($bundle === null || $bundle->items === []) {
            CartResponse::send(Toast::error(__('Pakket niet gevonden.', 'minomarkt')), 400, timing: $timing);
        }

        /** @var array<int|string, mixed> $selections */
        $selections = PostRequest::arr('selections');
        $validator = ProductOptions::validator();

        $errors = [];
        $perItemSelections = [];

        foreach ($bundle->items as $index => $item) {
            $product = wc_get_product($item->productId);
            if (!$product instanceof \WC_Product || !$product->is_purchasable() || !$product->is_in_stock() || !$product->has_enough_stock($item->quantity)) {
                $errors[] = sprintf(
                    /* translators: %s: product name */
                    __('"%s" is niet meer beschikbaar.', 'minomarkt'),
                    $product instanceof \WC_Product ? $product->get_name() : '#' . $item->productId,
                );
                continue;
            }

            $rawForItem = is_array($selections[$index] ?? null) ? $selections[$index] : [];
            $result = $validator->validate($item->productId, $rawForItem);
            if (!$result['valid']) {
                $errors = array_merge($errors, $result['errors']);
                continue;
            }

            $perItemSelections[$index] = $rawForItem;
        }

        if ($errors !== []) {
            CartResponse::send(Toast::error(implode(' ', $errors)), 400, timing: $timing);
        }

        $token = wp_generate_uuid4();
        $originalPost = $_POST;
        wc_clear_notices();

        $addedKeys = [];
        $failed = false;

        foreach ($bundle->items as $index => $item) {
            $_POST[ProductOptionsPipeline::POST_KEY] = $perItemSelections[$index] ?? [];

            if (!(bool) apply_filters('woocommerce_add_to_cart_validation', true, $item->productId, $item->quantity)) {
                $failed = true;
                break;
            }

            $key = $cart->add_to_cart(
                $item->productId,
                $item->quantity,
                0,
                [],
                ['mino_bundle' => ['id' => $bundle->id, 'token' => $token, 'title' => $bundle->title]],
            );

            if (!is_string($key)) {
                $failed = true;
                break;
            }

            $addedKeys[] = $key;
        }

        $_POST = $originalPost;

        if ($failed) {
            foreach ($addedKeys as $addedKey) {
                $cart->remove_cart_item($addedKey);
            }
            $message = self::firstErrorNotice(__('Kon dit pakket niet volledig toevoegen.', 'minomarkt'));
            wc_clear_notices();
            CartResponse::send(Toast::error($message), 400, timing: $timing);
        }

        CartResponse::send(Toast::success(
            sprintf(
                /* translators: %s: bundle title */
                __('%s toegevoegd aan winkelmandje', 'minomarkt'),
                $bundle->title,
            ),
            wc_get_cart_url(),
        ), timing: $timing);
    }

    public function handleRemove(): void
    {
        $this->verifyNonce();
        $this->throttle();
        $cart = $this->requireCart();

        $token = PostRequest::text('bundle_token');
        if ($token === '') {
            wp_send_json(CartResponse::payload(Toast::error(__('Pakket niet gevonden.', 'minomarkt')), 400), 400);
        }

        $keys = [];
        foreach ($cart->get_cart() as $key => $values) {
            $bundle = CartResponse::bundleData($values);
            if ($bundle !== null && $bundle['token'] === $token) {
                $keys[] = $key;
            }
        }

        if ($keys === []) {
            wp_send_json(CartResponse::payload(Toast::error(__('Pakket niet gevonden.', 'minomarkt')), 404), 404);
        }

        foreach ($keys as $key) {
            $cart->remove_cart_item($key);
        }

        wp_send_json(CartResponse::payload(Toast::success(__('Pakket verwijderd uit winkelmandje', 'minomarkt'))));
    }

    public function applyDiscounts(\WC_Cart $cart): void
    {
        $this->feeDiscounts = [];

        if (is_admin() && !wp_doing_ajax()) {
            return;
        }

        $customer = $cart->get_customer();
        foreach (self::computeGroups($cart) as $group) {
            if ($group['discount'] <= 0) {
                continue;
            }

            $bundle = Bundle::find($group['id']);
            if ($bundle === null) {
                continue;
            }

            $discount = BundleDiscount::fromBundle(
                $bundle,
                sprintf(
                    /* translators: %s: bundle title */
                    __('Pakketkorting: %s', 'minomarkt'),
                    $bundle->title,
                ),
                $customer,
            );
            if ($discount->gross <= 0) {
                continue;
            }

            $existing = $this->feeDiscounts[$discount->feeId] ?? null;
            $this->feeDiscounts[$discount->feeId] = $existing === null ? $discount : $existing->withAdded($discount);
        }

        foreach ($this->feeDiscounts as $discount) {
            $cart->add_fee($discount->label, -$discount->net(), false);
        }
    }

    /**
     * @param array<int, float> $taxes
     * @return array<int, float>
     */
    public function bundleFeeTaxes(array $taxes, \stdClass $fee): array
    {
        $feeObject = $fee->object ?? null;
        if (!$feeObject instanceof \stdClass) {
            return $taxes;
        }

        $discount = $this->feeDiscounts[(string) ($feeObject->id ?? '')] ?? null;
        if ($discount === null || !$discount->matchesPrecisionTotal((float) ($fee->total ?? 0.0))) {
            return $taxes;
        }

        return $discount->precisionTaxes();
    }

    /**
     * @return array<string, array{id: int, title: string, discount: float}>
     */
    public static function computeGroups(\WC_Cart $cart): array
    {
        $ids = [];
        $present = [];

        foreach ($cart->get_cart() as $values) {
            $bundle = CartResponse::bundleData($values);
            if ($bundle === null || $bundle['token'] === '') {
                continue;
            }

            $product = $values['data'] ?? null;
            if (!$product instanceof \WC_Product) {
                continue;
            }

            $token = $bundle['token'];
            $quantity = (int) $values['quantity'];
            $productId = (int) ($values['product_id'] ?? 0);

            $ids[$token] ??= $bundle['id'];
            $present[$token][$productId] = ($present[$token][$productId] ?? 0) + $quantity;
        }

        $groups = [];
        foreach ($ids as $token => $id) {
            $bundle = Bundle::find($id);
            $groups[$token] = [
                'id' => $id,
                'title' => $bundle !== null ? $bundle->title : '',
                'discount' => $bundle !== null && self::isComplete($bundle, $present[$token] ?? [])
                    ? $bundle->savings()
                    : 0.0,
            ];
        }

        return $groups;
    }

    /**
     * @param array<int, int> $presentQuantities
     */
    private static function isComplete(Bundle $bundle, array $presentQuantities): bool
    {
        $expected = [];
        foreach ($bundle->items as $item) {
            $expected[$item->productId] = ($expected[$item->productId] ?? 0) + $item->quantity;
        }

        foreach ($expected as $productId => $quantity) {
            if (($presentQuantities[$productId] ?? 0) < $quantity) {
                return false;
            }
        }

        return true;
    }

    private function throttle(): void
    {
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::AjaxBundle, ClientAddress::forRateLimiting())) {
            wp_send_json(CartResponse::payload(Toast::error(RateLimitScope::AjaxBundle->message()), 429), 429);
        }
    }
}
