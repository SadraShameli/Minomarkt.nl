<?php

declare(strict_types=1);

namespace App\ThirdParty\Bundle;

use App\Core\Http\AbstractAjaxHandler;
use App\Core\Http\CartAddTiming;
use App\Core\Http\ClientAddress;
use App\Core\Http\PostRequest;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\CartResponse;
use App\Helpers\Toast;
use App\ThirdParty\Woo\CartRestoration;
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
        add_action('wp_ajax_mino_bundle_update', [$this, 'handleUpdate']);
        add_action('wp_ajax_nopriv_mino_bundle_update', [$this, 'handleUpdate']);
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

        /** @var array<int|string, mixed> $selections */
        $selections = PostRequest::arr('selections');
        $validator = ProductOptions::validator();

        $packages = max(1, PostRequest::int('quantity', 1));
        $unavailable = self::unavailableMessage($bundle, $packages);
        if ($unavailable !== '') {
            CartResponse::send(Toast::error($unavailable), 400, timing: $timing);
        }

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
            CartResponse::send(Toast::error(implode(' ', $errors)), 400, timing: $timing);
        }

        $refusal = $this->addPackages($cart, $bundle, $lines, $packages);
        if ($refusal !== null) {
            CartResponse::send(Toast::error($refusal), 400, timing: $timing);
        }

        CartResponse::send(Toast::success(
            sprintf(
                /* translators: %s: bundle title */
                __('%s toegevoegd aan winkelmandje', 'minomarkt'),
                $packages > 1 ? $packages . '× ' . $bundle->title : $bundle->title,
            ),
            wc_get_cart_url(),
        ), timing: $timing);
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

        CartResponse::send(Toast::success(__('Pakket verwijderd uit winkelmandje', 'minomarkt')));
    }

    private function repeat(\WC_Cart $cart, CartPackage $package, int $times): ?string
    {
        $bundle = Bundle::find($package->bundleId);
        $isComplete = $bundle !== null && self::isComplete($bundle, self::quantitiesOf($package->lines()));
        if (!$isComplete) {
            return __('Kon dit pakket niet volledig toevoegen.', 'minomarkt');
        }

        $unavailable = self::unavailableMessage($bundle, $package->quantity() + $times);

        return $unavailable !== '' ? $unavailable : $this->addPackages($cart, $bundle, $package->lines(), $times);
    }

    /**
     * @param list<PackageLine> $lines
     */
    private function addPackages(\WC_Cart $cart, Bundle $bundle, array $lines, int $times): ?string
    {
        $contents = $cart->get_cart_contents();
        $removed = $cart->get_removed_cart_contents();
        $post = $_POST;
        wc_clear_notices();

        for ($package = 0; $package < $times; ++$package) {
            if ($this->addPackage($cart, $bundle, $lines)) {
                continue;
            }

            array_map($cart->remove_cart_item(...), array_keys(array_diff_key($cart->get_cart_contents(), $contents)));
            $cart->set_removed_cart_contents($removed);
            $cart->calculate_totals();
            $_POST = $post;
            $refusal = self::firstErrorNotice(__('Kon dit pakket niet volledig toevoegen.', 'minomarkt'));
            wc_clear_notices();

            return $refusal;
        }

        $_POST = $post;

        return null;
    }

    /**
     * @param list<PackageLine> $lines
     */
    private function addPackage(\WC_Cart $cart, Bundle $bundle, array $lines): bool
    {
        $package = ['mino_bundle' => ['id' => $bundle->id, 'token' => wp_generate_uuid4(), 'title' => $bundle->title]];

        return array_all($lines, static function (PackageLine $line) use ($cart, $package): bool {
            $_POST[ProductOptionsPipeline::POST_KEY] = $line->selections;

            return (bool) apply_filters('woocommerce_add_to_cart_validation', true, $line->productId, $line->quantity)
                && is_string($cart->add_to_cart($line->productId, $line->quantity, 0, [], $package));
        });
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

    /**
     * @param list<PackageLine> $lines
     * @return array<int, int>
     */
    private static function quantitiesOf(array $lines): array
    {
        $quantities = [];
        foreach ($lines as $line) {
            $quantities[$line->productId] = ($quantities[$line->productId] ?? 0) + $line->quantity;
        }

        return $quantities;
    }

    private static function unavailableMessage(Bundle $bundle, int $packages): string
    {
        $unavailable = array_filter($bundle->items, static fn (BundleItem $item): bool => !$item->isAvailable($packages));

        return implode(' ', array_map(static function (BundleItem $item): string {
            $product = wc_get_product($item->productId);

            return sprintf(
                /* translators: %s: product name */
                __('"%s" is niet beschikbaar.', 'minomarkt'),
                $product instanceof \WC_Product ? $product->get_name() : '#' . $item->productId,
            );
        }, $unavailable));
    }

    private static function throttle(RateLimitScope $scope): void
    {
        if (FixedWindowLimiter::tooManyRequests($scope, ClientAddress::forRateLimiting())) {
            CartResponse::send(Toast::error($scope->message()), 429);
        }
    }
}
