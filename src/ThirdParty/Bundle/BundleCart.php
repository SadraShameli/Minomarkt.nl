<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Core\Http\AbstractAjaxHandler;
use App\Core\Http\CartAddTiming;
use App\Core\Http\ClientAddress;
use App\Core\Http\PostRequest;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Core\WooContext;
use App\Helpers\CartResponse;
use App\Helpers\Toast;
use App\Order\OrderMeta;
use App\ThirdParty\Analytics\Ga4Items;
use App\ThirdParty\Woo\CartAdditions;
use App\ThirdParty\Woo\CartReplacement;
use App\ThirdParty\Woo\CartRestoration;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;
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
        add_action('wp_ajax_mino_bundle_change', [$this, 'handleChange']);
        add_action('wp_ajax_nopriv_mino_bundle_change', [$this, 'handleChange']);
        add_action('wp_ajax_mino_bundle_update', [$this, 'handleUpdate']);
        add_action('wp_ajax_nopriv_mino_bundle_update', [$this, 'handleUpdate']);
        add_action('wp_ajax_mino_bundle_remove', [$this, 'handleRemove']);
        add_action('wp_ajax_nopriv_mino_bundle_remove', [$this, 'handleRemove']);
        add_action('woocommerce_cart_calculate_fees', [$this, 'applyDiscounts']);
        add_filter('woocommerce_cart_totals_get_fees_from_cart_taxes', [$this, 'bundleFeeTaxes'], 10, 2);
        add_action('woocommerce_checkout_create_order_line_item', [$this, 'markOrderLine'], 10, 3);
        add_filter('woocommerce_hidden_order_itemmeta', [$this, 'hideItemMeta']);
    }

    public function handleConfigure(): void
    {
        $this->verifyNonce();

        $bundle = Bundle::find(PostRequest::absInt('bundle_id'));
        if ($bundle === null) {
            wp_send_json(['ok' => false, 'error' => 'not_found'], 404);
        }

        $html = (string) Timber::compile('components/bundle-configure-body.twig', (new BundleWindow($bundle))->context());

        wp_send_json(['ok' => true, 'html' => $html]);
    }

    public function handleAdd(): void
    {
        $timing = CartAddTiming::start();
        $this->verifyNonce();
        self::throttle(RateLimitScope::AjaxBundle);
        $cart = $this->requireCart();

        $bundle = Bundle::find(PostRequest::absInt('bundle_id'));
        if ($bundle === null || $bundle->items === []) {
            CartResponse::send(Toast::error(__('Pakket niet gevonden.', 'minomarkt')), 400, timing: $timing);
        }

        $packages = max(1, PostRequest::int('quantity', 1));
        $lines = self::chosenLines($bundle, $packages, $timing);
        $before = CartAdditions::quantities($cart);
        $refusal = (new PackageCart($cart))->add($bundle, $lines, $packages);
        if ($refusal !== null) {
            CartResponse::send(Toast::error($refusal), 400, timing: $timing);
        }

        CartResponse::send(Toast::success(
            sprintf(
                __('%s toegevoegd aan winkelmandje', 'minomarkt'),
                $packages > 1 ? $packages . '× ' . $bundle->title : $bundle->title,
            ),
            wc_get_cart_url(),
            $bundle->imageId !== null ? (string) wp_get_attachment_image_url($bundle->imageId, 'thumbnail') : null,
        ), timing: $timing, addedPackage: Ga4Items::addedToCart($cart, CartAdditions::since($cart, $before))->first());
    }

    public function handleChange(): void
    {
        $this->verifyNonce();
        self::throttle(RateLimitScope::AjaxCart);
        $cart = $this->requireCart();

        $package = CartPackage::find($cart, PostRequest::text('bundle_token'));
        $bundle = $package !== null ? Bundle::find($package->bundleId) : null;
        if ($package === null || $bundle === null || $bundle->items === []) {
            CartResponse::send(Toast::error(__('Pakket niet gevonden.', 'minomarkt')), 404);
        }

        $packages = max(1, PostRequest::int('quantity', $package->quantity()));
        $lines = self::chosenLines($bundle, $packages);
        $tokens = $package->tokens();
        $refusal = (new CartReplacement($cart))->replace(
            $package->keysOfLast($package->quantity()),
            static fn (): ?string => (new PackageCart($cart))->add($bundle, $lines, $packages, $tokens),
        );
        if ($refusal !== null) {
            CartResponse::send(Toast::error($refusal), 400);
        }

        CartResponse::send(addedItemKey: $tokens[0], replacedItemKey: $tokens[0]);
    }

    public function handleUpdate(): void
    {
        $this->verifyNonce();
        self::throttle(RateLimitScope::AjaxCart);
        $cart = $this->requireCart();

        $package = CartPackage::find($cart, PostRequest::text('bundle_token'));
        if ($package === null) {
            CartResponse::send(Toast::error(__('Pakket niet gevonden.', 'minomarkt')), 404);
        }

        $missing = max(1, PostRequest::int('quantity', 1)) - $package->quantity();
        if ($missing < 0) {
            array_map($cart->remove_cart_item(...), $package->keysOfLast(-$missing));
        }
        if ($missing <= 0) {
            CartResponse::send();
        }

        $refusal = $this->repeat($cart, $package, $missing);
        CartResponse::send($refusal === null ? null : Toast::error($refusal), $refusal === null ? 200 : 400);
    }

    public function handleRemove(): void
    {
        $this->verifyNonce();
        self::throttle(RateLimitScope::AjaxCart);
        $cart = $this->requireCart();

        $package = CartPackage::find($cart, PostRequest::text('bundle_token'));
        if ($package === null) {
            CartResponse::send(Toast::error(__('Pakket niet gevonden.', 'minomarkt')), 404);
        }

        (new CartRestoration($cart))->remove($package->keysOfLast($package->quantity()));

        CartResponse::send(Toast::success(sprintf(__('%s verwijderd uit winkelmandje', 'minomarkt'), $package->title)));
    }

    /**
     * @return list<PackageLine>
     */
    private static function chosenLines(Bundle $bundle, int $packages, ?CartAddTiming $timing = null): array
    {
        $unavailable = PackageCart::unavailableMessage($bundle, $packages);
        if ($unavailable !== '') {
            CartResponse::send(Toast::error($unavailable), 400, timing: $timing);
        }

        /** @var array<int|string, mixed> $selections */
        $selections = PostRequest::arr('selections');
        $validator = ProductOptions::validator();
        $errors = [];
        $lines = [];

        foreach ($bundle->items as $index => $item) {
            $rawForItem = is_array($selections[$index] ?? null) ? $selections[$index] : [];
            $result = $validator->validate($item->productId, $rawForItem);
            if (!$result['valid']) {
                $errors = array_merge($errors, $result['errors']);
                continue;
            }

            $lines[] = new PackageLine($item->productId, $item->quantity, $rawForItem);
        }

        if ($errors !== []) {
            CartResponse::send(Toast::errors($errors), 400, timing: $timing);
        }

        return $lines;
    }

    private function repeat(\WC_Cart $cart, CartPackage $package, int $times): ?string
    {
        $bundle = Bundle::find($package->bundleId);
        if ($bundle === null) {
            return PackageCart::incompleteMessage();
        }

        return PackageCart::obstacle($bundle, $package->lines(), $package->quantity() + $times)
            ?? (new PackageCart($cart))->add($bundle, $package->lines(), $times);
    }

    /**
     * @param array<string, mixed> $values
     */
    public function markOrderLine(\WC_Order_Item_Product $item, string $cartItemKey, array $values): void
    {
        $bundle = BundleReference::inItem($values);
        $cart = WooContext::cart();
        if ($bundle === null || $bundle->token === '' || $cart === null) {
            return;
        }

        $savings = self::computeGroups($cart)[$bundle->token]['discount'] ?? 0.0;
        (new PackageMark($bundle->id, $bundle->token, $bundle->title, round($savings, wc_get_price_decimals())))->stamp($item);
    }

    /**
     * @param array<int, string> $keys
     * @return array<int, string>
     */
    public function hideItemMeta(array $keys): array
    {
        $keys[] = OrderMeta::ITEM_PACKAGE->value;

        return $keys;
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

            $discount = BundleDiscount::fromBundle($bundle, BundleDiscount::labelFor($bundle->title), $customer);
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
            $bundle = BundleReference::inItem($values);
            if ($bundle === null || $bundle->token === '') {
                continue;
            }

            $product = $values['data'] ?? null;
            if (!$product instanceof \WC_Product) {
                continue;
            }

            $token = $bundle->token;
            $quantity = (int) $values['quantity'];
            $productId = (int) ($values['product_id'] ?? 0);

            $ids[$token] ??= $bundle->id;
            $present[$token][$productId] = ($present[$token][$productId] ?? 0) + $quantity;
        }

        $groups = [];
        foreach ($ids as $token => $id) {
            $bundle = Bundle::find($id);
            $groups[$token] = [
                'id' => $id,
                'title' => $bundle !== null ? $bundle->title : '',
                'discount' => $bundle !== null && PackageCart::isComplete($bundle, $present[$token] ?? [])
                    ? $bundle->savings()
                    : 0.0,
            ];
        }

        return $groups;
    }

    private static function throttle(RateLimitScope $scope): void
    {
        if (FixedWindowLimiter::tooManyRequests($scope, ClientAddress::forRateLimiting())) {
            CartResponse::send(Toast::error($scope->message()), 429);
        }
    }
}
