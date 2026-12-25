<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;

final class OrderLimits implements Bootable
{
    public function __construct(
        private readonly OptionsRepository $options = new OptionsRepository(),
    ) {
    }

    public function boot(): void
    {
        add_action('woocommerce_check_cart_items', [$this, 'enforce']);
        add_filter('woocommerce_add_to_cart_validation', [$this, 'validateAddition'], 30, 3);
        add_filter('woocommerce_update_cart_validation', [$this, 'validateUpdate'], 30, 4);
    }

    public function enforce(): void
    {
        foreach ($this->violations() as $message) {
            wc_add_notice($message, 'error', CheckoutRejection::OrderLimit->noticeData());
        }
    }

    public function validateAddition(bool $passed, int $productId, int|float $quantity): bool
    {
        return $passed && $this->accepts($productId, (float) $quantity);
    }

    /**
     * @param array<string, mixed> $values
     */
    public function validateUpdate(bool $passed, string $cartItemKey, array $values, int|float $quantity): bool
    {
        $productId = is_numeric($values['product_id'] ?? null) ? (int) $values['product_id'] : 0;
        $current = is_numeric($values['quantity'] ?? null) ? (float) $values['quantity'] : 0.0;
        $delta = (float) $quantity - $current;

        return $passed && ($delta <= 0 || $this->accepts($productId, $delta));
    }

    private function accepts(int $productId, float $quantity): bool
    {
        $violations = $this->violations($productId, $quantity);
        if ($violations === []) {
            return true;
        }

        wc_add_notice($violations[0], 'error');

        return false;
    }

    /**
     * @return list<string>
     */
    private function violations(int $extraProductId = 0, float $extraQuantity = 0.0): array
    {
        if (!function_exists('WC') || !WC()->cart instanceof \WC_Cart) {
            return [];
        }

        $pickup = $this->options->pickup();
        $maxItems = $pickup->maxTotalItems();
        $maxWeight = $pickup->maxTotalWeightKg();
        $maxPerProduct = $pickup->maxItemsPerProduct();

        $totalItems = 0.0;
        $totalWeight = 0.0;
        /** @var array<int, float> $perProduct */
        $perProduct = [];

        if ($extraProductId > 0 && $extraQuantity > 0) {
            $extraProduct = wc_get_product($extraProductId);
            $totalItems = $extraQuantity;
            $totalWeight = $extraProduct instanceof \WC_Product ? (float) $extraProduct->get_weight() * $extraQuantity : 0.0;
            $perProduct[$extraProductId] = $extraQuantity;
        }

        foreach (WC()->cart->get_cart() as $item) {
            /** @var \WC_Product $product */
            $product = $item['data'];
            $qty = (float) $item['quantity'];
            $productId = (int) $item['product_id'];

            $totalItems += $qty;
            $totalWeight += (float) $product->get_weight() * $qty;
            $perProduct[$productId] = ($perProduct[$productId] ?? 0) + $qty;
        }

        if ($totalItems <= 0) {
            return [];
        }

        $messages = [];

        if ($totalItems > $maxItems) {
            $messages[] = sprintf(__('Maximaal %d producten per bestelling. Elk gerecht in een pakket telt mee.', 'minomarkt'), $maxItems);
        }

        if ($totalWeight > $maxWeight) {
            $messages[] = sprintf(__('Maximaal %d kg per bestelling.', 'minomarkt'), $maxWeight);
        }

        foreach ($perProduct as $productId => $qty) {
            if ($qty > $maxPerProduct) {
                $product = wc_get_product($productId);
                $name = $product ? $product->get_name() : __('Product', 'minomarkt');
                $messages[] = sprintf(__('Maximaal %1$d× %2$s per bestelling.', 'minomarkt'), $maxPerProduct, $name);
            }
        }

        return $messages;
    }
}
