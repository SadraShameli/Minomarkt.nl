<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use App\Core\Content\PostStatus;
use App\Order\OrderMeta;
use App\Order\OrderStatus;
use App\Product\Product;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;
use Automattic\WooCommerce\StoreApi\Exceptions\RouteException;

final class ProductOptionsPipeline
{
    public const CART_META_KEY = 'mino_options';

    public const POST_KEY = 'mino_options';

    public const string REQUIRES_REVIEW_KEY = 'mino_options_require_review';

    private const string BASE_PRICE_KEY = 'mino_options_base_price';

    public function __construct(
        private readonly OptionGroupRegistry $registry,
        private readonly OptionValidator $validator,
        private readonly OptionPriceCalculator $calculator,
        private readonly OptionInventory $inventory,
    ) {
        add_filter('woocommerce_is_purchasable', [$this, 'isPurchasableWithOptions'], 10, 2);
        add_filter('woocommerce_variable_is_purchasable', [$this, 'isPurchasableWithOptions'], 10, 2);
        add_filter('woocommerce_add_to_cart_validation', [$this, 'validateAddToCart'], 10, 6);
        add_filter('woocommerce_add_cart_item_data', [$this, 'captureOnAddToCart'], 10, 4);
        add_filter('woocommerce_update_cart_validation', [$this, 'validateCartUpdate'], 20, 4);
        add_action('woocommerce_check_cart_items', [$this, 'validateCart']);
        add_filter('woocommerce_get_cart_item_from_session', [$this, 'restoreFromSession']);
        add_filter('woocommerce_get_item_data', [$this, 'displayInCart'], 10, 2);
        add_action('woocommerce_before_calculate_totals', [$this, 'restoreBasePrices'], PHP_INT_MIN);
        add_action('woocommerce_before_calculate_totals', [$this, 'applyPriceDeltas'], 25);
        add_action('woocommerce_checkout_create_order_line_item', [$this, 'persistOnOrder'], 10, 4);
        add_filter('woocommerce_hidden_order_itemmeta', [$this, 'hideItemMeta']);
        add_action('woocommerce_reduce_order_stock', [$this, 'onStockReduced']);
        add_action('woocommerce_restore_order_stock', [$this, 'onStockRestored']);
        add_action('woocommerce_payment_complete', [$this, 'synchronizeStock']);
        add_action('woocommerce_checkout_order_created', [$this, 'reserveStock'], 10);
        add_action('woocommerce_store_api_checkout_order_processed', [$this, 'reserveStoreApiStock'], 10);
        add_action('woocommerce_checkout_order_exception', [$this->inventory, 'releaseFailedCheckout']);
        add_action('woocommerce_resume_order', [$this->inventory, 'prepareResumption'], PHP_INT_MIN);
        add_action('woocommerce_before_pay_action', [$this, 'guardPayment'], 15);
        add_action('woocommerce_refund_created', [$this, 'refundStock'], 10, 2);
        add_action('acf/save_post', [$this->inventory, 'lockPostSave'], 1);
        add_action('acf/save_post', [$this->inventory, 'releasePostSave'], PHP_INT_MAX);
        add_action('shutdown', [$this->inventory, 'releasePostLocks'], PHP_INT_MAX);
        foreach (array_unique([WcOrderStatus::PENDING, WcOrderStatus::FAILED, WcOrderStatus::CANCELLED, WcOrderStatus::REFUNDED, WcOrderStatus::PROCESSING, WcOrderStatus::ON_HOLD, WcOrderStatus::COMPLETED, ...OrderStatus::activeValues()]) as $status) {
            add_action('woocommerce_order_status_' . $status, [$this, 'synchronizeStock'], PHP_INT_MIN);
        }
    }

    public function isPurchasableWithOptions(bool $purchasable, \WC_Product $product): bool
    {
        if ($purchasable) {
            return $purchasable;
        }

        $groups = $this->registry->getForProduct($product->get_id());
        if ($groups === []) {
            return $purchasable;
        }

        if ($product->get_status() !== PostStatus::Publish->value && !current_user_can('edit_post', $product->get_id())) {
            return false;
        }

        return true;
    }

    /**
     * @param array<string, string> $variation
     * @param array<string, mixed> $cartItemData
     */
    public function validateAddToCart(bool $passed, int $productId, float|int $quantity, int $variationId = 0, array $variation = [], array $cartItemData = []): bool
    {
        if (!$passed) {
            return false;
        }
        if (!Product::isOpenToVisitor($productId)) {
            wc_add_notice(Product::unavailableMessage(), 'error');

            return false;
        }
        $rawSelections = isset($cartItemData[self::CART_META_KEY])
            ? OptionChoices::fromStored($cartItemData[self::CART_META_KEY])->input()
            : $this->readSelections($productId, $cartItemData);
        $result = $this->validator->validate($productId, $rawSelections);

        if (!$result['valid']) {
            foreach ($result['errors'] as $error) {
                wc_add_notice($error, 'error');
            }

            return false;
        }

        try {
            $this->inventory->validateAddition($productId, OptionChoices::fromStored($result['normalized']), $quantity);
        } catch (OptionInventoryRejected|OptionInventoryStorageUnavailable|OptionInventoryBusy $error) {
            wc_add_notice($error->getMessage(), 'error');

            return false;
        }

        return true;
    }

    /**
     * @param array<string, mixed> $cartItemData
     * @return array<string, mixed>
     */
    public function captureOnAddToCart(array $cartItemData, int $productId, int $variationId, int|float $quantity = 1): array
    {
        $rawSelections = $this->readSelections($productId, $cartItemData);
        unset($cartItemData[self::CART_META_KEY], $cartItemData[self::BASE_PRICE_KEY], $cartItemData[self::REQUIRES_REVIEW_KEY], $cartItemData[CapturedOptions::CART_DATA_KEY]);

        $result = $this->validator->validate($productId, $rawSelections);

        if (!$result['valid']) {
            throw new \RuntimeException(implode(' ', $result['errors']));
        }

        if ($result['normalized'] === []) {
            return $cartItemData;
        }

        $this->inventory->validateAddition($productId, OptionChoices::fromStored($result['normalized']), $quantity);

        $cartItemData[self::CART_META_KEY] = $result['normalized'];

        return $cartItemData;
    }

    /**
     * @param array<string, mixed> $cartItem
     * @return array<string, mixed>
     */
    public function restoreFromSession(array $cartItem): array
    {
        unset($cartItem[self::BASE_PRICE_KEY]);
        unset($cartItem[self::REQUIRES_REVIEW_KEY]);
        if (!array_key_exists(self::CART_META_KEY, $cartItem)) {
            return $cartItem;
        }

        $stored = $cartItem[self::CART_META_KEY];
        $productId = (int) ($cartItem['product_id'] ?? 0);

        $restored = [];
        $invalid = false;
        if (is_array($stored) && $productId > 0) {
            foreach ($stored as $selection) {
                if (!is_array($selection)) {
                    $invalid = true;
                    continue;
                }
                $groupKey = isset($selection['group']) && is_string($selection['group']) ? $selection['group'] : '';
                $optionSlug = isset($selection['slug']) && is_string($selection['slug']) ? $selection['slug'] : '';
                if ($groupKey === '' || $optionSlug === '') {
                    $invalid = true;
                    continue;
                }
                $group = $this->registry->getByKey($productId, $groupKey);
                $option = $this->registry->findOption($productId, $groupKey, $optionSlug);
                if ($group === null || $option === null) {
                    $restored[$groupKey . '|' . $optionSlug] = $selection;
                    $invalid = true;
                    continue;
                }
                if (!$option->available) {
                    $invalid = true;
                }
                $restored[$groupKey . '|' . $optionSlug] = $option->toCartSelection($group);
            }
        }
        if (!is_array($stored)) {
            $invalid = true;
        }
        if ($invalid) {
            $cartItem[self::REQUIRES_REVIEW_KEY] = true;
        }

        if ($restored === []) {
            unset($cartItem[self::CART_META_KEY]);

            return $cartItem;
        }

        $cartItem[self::CART_META_KEY] = array_values($restored);

        return $cartItem;
    }

    /**
     * @param array<int, array{name: string, value: string}> $data
     * @param array<string, mixed> $cartItem
     * @return array<int, array{name: string, value: string}>
     */
    public function displayInCart(array $data, array $cartItem): array
    {
        $selections = $this->extractSelections($cartItem);
        if ($selections === []) {
            return $data;
        }

        $grouped = [];
        foreach ($selections as $selection) {
            $label = (string) ($selection['groupLabel'] ?? $selection['group']);
            $grouped[$label][] = (string) $selection['label'];
        }

        foreach ($grouped as $groupLabel => $labels) {
            $data[] = [
                'name' => $groupLabel,
                'value' => implode(', ', $labels),
            ];
        }

        return $data;
    }

    public function restoreBasePrices(\WC_Cart $cart): void
    {
        if (!$this->pricingAllowed()) {
            return;
        }
        foreach ($cart->get_cart() as $key => $item) {
            if (!$this->hasConfiguredPrice($item)) {
                continue;
            }
            $product = $this->productFor($item);
            $base = isset($item[self::BASE_PRICE_KEY]) ? (float) $item[self::BASE_PRICE_KEY] : (float) $product->get_price('edit');
            $reset = clone $product;
            $reset->set_price((string) $base);
            $cart->cart_contents[$key]['data'] = $reset;
            $cart->cart_contents[$key][self::BASE_PRICE_KEY] = $base;
        }
    }

    public function applyPriceDeltas(\WC_Cart $cart): void
    {
        if (!$this->pricingAllowed()) {
            return;
        }
        foreach ($cart->get_cart() as $key => $item) {
            if (!$this->hasConfiguredPrice($item)) {
                continue;
            }
            $product = $this->productFor($item);
            $base = (float) $product->get_price('edit');
            $delta = $this->calculator->sumDeltas($this->extractSelections($item));
            $configured = clone $product;
            $configured->set_price((string) ($base + $delta));
            $cart->cart_contents[$key]['data'] = $configured;
        }
    }

    private function pricingAllowed(): bool
    {
        return !is_admin() || wp_doing_ajax();
    }

    /** @param array<string, mixed> $item */
    private function hasConfiguredPrice(array $item): bool
    {
        return $this->extractSelections($item) !== [] || isset($item[self::BASE_PRICE_KEY]);
    }

    /** @param array<string, mixed> $item */
    private function productFor(array $item): \WC_Product
    {
        $product = $item['data'] ?? null;
        if (!$product instanceof \WC_Product) {
            throw new OptionPriceUnavailable();
        }

        return $product;
    }

    /**
     * @param array<string, mixed> $values
     */
    public function persistOnOrder(\WC_Order_Item_Product $orderItem, string $cartItemKey, array $values, \WC_Order $order): void
    {
        $selections = $this->extractSelections($values);
        if ($selections === []) {
            return;
        }

        $grouped = [];
        foreach ($selections as $selection) {
            $label = (string) ($selection['groupLabel'] ?? $selection['group']);
            $grouped[$label][] = (string) $selection['label'];
        }

        foreach ($grouped as $groupLabel => $labels) {
            $orderItem->add_meta_data($groupLabel, implode(', ', $labels));
        }

        $orderItem->add_meta_data(OrderMeta::ITEM_OPTIONS->value, (string) wp_json_encode($selections), true);
    }

    /**
     * @param array<int, string> $keys
     * @return array<int, string>
     */
    public function hideItemMeta(array $keys): array
    {
        $keys[] = OrderMeta::ITEM_OPTIONS->value;

        return $keys;
    }

    public function onStockReduced(\WC_Order $order): void
    {
        $this->synchronizeStock((int) $order->get_id());
    }

    public function onStockRestored(\WC_Order $order): void
    {
        try {
            $this->inventory->synchronize((int) $order->get_id(), OptionInventoryOperation::Restore);
        } catch (\Throwable $error) {
            $this->inventory->recordFailure((int) $order->get_id(), $error);
        }
    }

    public function synchronizeStock(int $orderId, ?\WC_Order $order = null): void
    {
        try {
            $this->inventory->reconcile($orderId);
        } catch (\Throwable $error) {
            $this->inventory->recordFailure($orderId, $error);
        }
    }

    public function reserveStock(\WC_Order $order): void
    {
        $this->inventory->reserve($order);
    }

    public function reserveStoreApiStock(\WC_Order $order): void
    {
        try {
            $this->reserveStock($order);
        } catch (OptionInventoryRejected|OptionInventoryStorageUnavailable|OptionInventoryBusy $error) {
            $code = OptionErrorCode::forFailure($error);

            throw new RouteException($code->value, $error->getMessage(), $code->status());
        }
    }

    public function guardPayment(\WC_Order $order): void
    {
        if (wc_notice_count('error') > 0) {
            return;
        }
        try {
            $this->reserveStock($order);
        } catch (OptionInventoryRejected|OptionInventoryStorageUnavailable|OptionInventoryBusy $error) {
            wc_add_notice($error->getMessage(), 'error');
        }
    }

    /** @param array<string, mixed> $args */
    public function refundStock(int $refundId, array $args): void
    {
        try {
            $this->inventory->refundCreated($refundId, $args);
        } catch (\Throwable $error) {
            $this->inventory->recordFailure((int) ($args['order_id'] ?? 0), $error);
        }
    }

    public function validateCart(): void
    {
        try {
            $this->inventory->validateCart();
        } catch (OptionInventoryRejected|OptionInventoryStorageUnavailable|OptionInventoryBusy $error) {
            wc_add_notice($error->getMessage(), 'error');
        }
    }

    /** @param array<string, mixed> $cartItem */
    public function validateCartUpdate(bool $passed, string $key, array $cartItem, int|float $quantity): bool
    {
        if (!$passed) {
            return false;
        }
        try {
            $this->inventory->validateUpdate($key, $quantity);
        } catch (OptionInventoryRejected|OptionInventoryStorageUnavailable|OptionInventoryBusy $error) {
            wc_add_notice($error->getMessage(), 'error');

            return false;
        }

        return true;
    }

    /**
     * @param array<string, mixed> $cartItemData
     * @return array<string, mixed>
     */
    private function readSelections(int $productId, array $cartItemData): array
    {
        $captured = $cartItemData[CapturedOptions::CART_DATA_KEY] ?? null;
        if ($captured instanceof CapturedOptions) {
            if ($captured->productId !== $productId) {
                throw new OptionInventoryRejected();
            }

            return $captured->choices->input();
        }
        $raw = $_POST[self::POST_KEY] ?? $_REQUEST[self::POST_KEY] ?? null;
        if (!is_array($raw)) {
            return [];
        }

        return wp_unslash($raw);
    }

    /**
     * @param array<string, mixed> $cartItem
     * @return array<int, array<string, mixed>>
     */
    private function extractSelections(array $cartItem): array
    {
        $selections = $cartItem[self::CART_META_KEY] ?? null;
        if (!is_array($selections)) {
            return [];
        }

        $out = [];
        foreach ($selections as $selection) {
            if (!is_array($selection) || empty($selection['slug']) || !isset($selection['priceDelta'])) {
                continue;
            }
            $out[] = $selection;
        }

        return $out;
    }
}
