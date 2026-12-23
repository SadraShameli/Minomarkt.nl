<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

use Automattic\WooCommerce\StoreApi\Exceptions\RouteException;

final class StoreApiValidator
{
    public function __construct(private readonly OptionValidator $validator, private readonly OptionInventory $inventory)
    {
        add_filter('woocommerce_store_api_add_to_cart_data', [$this, 'prepare'], 10, 2);
        add_action('woocommerce_store_api_validate_add_to_cart', [$this, 'validate'], 10, 2);
        add_action('woocommerce_store_api_cart_errors', [$this, 'cartErrors'], 10, 2);
    }

    /**
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public function prepare(array $data, \WP_REST_Request $request): array
    {
        $product = wc_get_product((int) ($data['id'] ?? 0));
        if (!$product instanceof \WC_Product) {
            return $data;
        }
        $productId = self::productId($product);
        $extensions = $request->get_param('extensions');
        $raw = is_array($extensions) && is_array($extensions[ProductOptionsPipeline::POST_KEY] ?? null) ? $extensions[ProductOptionsPipeline::POST_KEY] : [];
        $result = $this->validator->validate($productId, $raw);
        if (!$result['valid']) {
            throw new RouteException(OptionErrorCode::Invalid->value, implode(' ', $result['errors']), OptionErrorCode::Invalid->status());
        }
        $choices = OptionChoices::fromStored($result['normalized']);
        $this->requireStock($productId, $choices, $data['quantity'] ?? null);
        $cartData = is_array($data['cart_item_data'] ?? null) ? $data['cart_item_data'] : [];
        $cartData[CapturedOptions::CART_DATA_KEY] = new CapturedOptions($productId, $choices);
        $data['cart_item_data'] = $cartData;

        return $data;
    }

    /**
     * @param array<string, mixed> $request
     */
    public function validate(\WC_Product $product, array $request): void
    {
        $rawSelections = [];

        $captured = $request['cart_item_data'][CapturedOptions::CART_DATA_KEY] ?? null;
        $productId = self::productId($product);
        if ($captured instanceof CapturedOptions && $captured->productId === $productId) {
            $rawSelections = $captured->choices->input();
        } elseif (isset($request['extensions'][ProductOptionsPipeline::POST_KEY]) && is_array($request['extensions'][ProductOptionsPipeline::POST_KEY])) {
            $rawSelections = $request['extensions'][ProductOptionsPipeline::POST_KEY];
        } elseif (isset($_REQUEST[ProductOptionsPipeline::POST_KEY]) && is_array($_REQUEST[ProductOptionsPipeline::POST_KEY])) {
            $rawSelections = wp_unslash($_REQUEST[ProductOptionsPipeline::POST_KEY]);
        }

        $result = $this->validator->validate($productId, $rawSelections);
        if ($result['valid']) {
            $this->requireStock($productId, OptionChoices::fromStored($result['normalized']), $request['quantity'] ?? null);

            return;
        }

        throw new RouteException(
            OptionErrorCode::Invalid->value,
            (string) ($result['errors'][0] ?? __('Ongeldige productopties.', 'minomarkt')),
            OptionErrorCode::Invalid->status(),
        );
    }

    public function cartErrors(\WP_Error $errors, \WC_Cart $cart): void
    {
        try {
            $this->inventory->validateCart();
        } catch (OptionInventoryRejected|OptionInventoryStorageUnavailable|OptionInventoryBusy $error) {
            $errors->add(OptionErrorCode::forFailure($error)->value, $error->getMessage());
        }
    }

    private function requireStock(int $productId, OptionChoices $choices, mixed $quantity): void
    {
        try {
            $this->inventory->validateAddition($productId, $choices, is_numeric($quantity) ? (float) $quantity : 1);
        } catch (OptionInventoryRejected|OptionInventoryStorageUnavailable|OptionInventoryBusy $error) {
            $code = OptionErrorCode::forFailure($error);

            throw new RouteException($code->value, $error->getMessage(), $code->status());
        }
    }

    private static function productId(\WC_Product $product): int
    {
        $parent = (int) $product->get_parent_id();

        return $parent > 0 ? $parent : (int) $product->get_id();
    }
}
