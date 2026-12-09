<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Order\OrderMeta;
use App\Product\DepositClass;
use App\Product\DepositMode;
use App\Product\Product;
use Timber\Timber;

final class DepositFee implements Bootable
{
    /**
     * @var array<string, string>
     */
    private array $suffixes = [];

    public function boot(): void
    {
        add_action('woocommerce_cart_calculate_fees', [$this, 'addFee']);
        add_action('woocommerce_checkout_create_order_line_item', [$this, 'storeUnit']);
        add_action('woocommerce_checkout_create_order', [$this, 'storeMode']);
        add_action('woocommerce_checkout_create_order_fee_item', [$this, 'tagSeparateFeeItem'], 10, 2);
        add_filter('woocommerce_hidden_order_itemmeta', [$this, 'hideItemMeta']);
        add_filter('woocommerce_get_price_suffix', [$this, 'appendPriceSuffix'], 10, 2);
    }

    public function addFee(\WC_Cart $cart): void
    {
        if (is_admin() && !wp_doing_ajax()) {
            return;
        }

        if (self::mode() !== DepositMode::Separate) {
            return;
        }

        $total = self::cartTotal($cart);
        if ($total <= 0) {
            return;
        }

        $cart->add_fee(self::feeName(), $total, false);
    }

    public function tagSeparateFeeItem(\WC_Order_Item_Fee $item, string|int $feeKey): void
    {
        if (self::mode() !== DepositMode::Separate || (string) $feeKey !== sanitize_title(self::feeName())) {
            return;
        }

        $item->add_meta_data(OrderMeta::DEPOSIT_FEE_ITEM->value, '1', true);
    }

    public function storeUnit(\WC_Order_Item_Product $item): void
    {
        if (self::mode() === DepositMode::Off) {
            return;
        }

        $amount = self::unitAmount($item->get_product_id());
        if ($amount <= 0) {
            return;
        }

        $item->add_meta_data(OrderMeta::ITEM_DEPOSIT_UNIT->value, wc_format_decimal($amount), true);
    }

    public function storeMode(\WC_Order $order): void
    {
        $mode = self::mode();
        if ($mode === DepositMode::Off) {
            return;
        }

        $order->update_meta_data(OrderMeta::DEPOSIT_MODE->value, $mode->value);
    }

    /**
     * @param array<int, string> $keys
     * @return array<int, string>
     */
    public function hideItemMeta(array $keys): array
    {
        $keys[] = OrderMeta::ITEM_DEPOSIT_UNIT->value;
        $keys[] = OrderMeta::DEPOSIT_FEE_ITEM->value;

        return $keys;
    }

    public function appendPriceSuffix(string $html, \WC_Product $product): string
    {
        if (is_admin() && !wp_doing_ajax()) {
            return $html;
        }

        $mode = self::mode();
        if ($mode === DepositMode::Off) {
            return $html;
        }

        $productId = $product instanceof \WC_Product_Variation ? $product->get_parent_id() : $product->get_id();
        $class = self::depositClass($productId);
        if ($class === DepositClass::None) {
            return $html;
        }

        $this->suffixes[$class->value] ??= (string) Timber::compile('components/price-deposit.twig', [
            'amountHtml' => (string) wc_price($class->amount()),
            'included' => $mode === DepositMode::IncludedInPrice,
        ]);

        return $html . $this->suffixes[$class->value];
    }

    public static function cartTotal(\WC_Cart $cart): float
    {
        $total = 0.0;
        foreach ($cart->get_cart() as $values) {
            $total += self::unitAmount((int) ($values['product_id'] ?? 0)) * (float) ($values['quantity'] ?? 0);
        }

        return round($total, wc_get_price_decimals());
    }

    public static function cartIncludedTotal(\WC_Cart $cart): float
    {
        return self::mode() === DepositMode::IncludedInPrice ? self::cartTotal($cart) : 0.0;
    }

    public static function orderIncludedTotal(\WC_Order $order): float
    {
        $mode = DepositMode::tryFrom((string) $order->get_meta(OrderMeta::DEPOSIT_MODE->value, true)) ?? DepositMode::Off;
        if ($mode !== DepositMode::IncludedInPrice) {
            return 0.0;
        }

        $total = 0.0;
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }
            $total += (float) $item->get_meta(OrderMeta::ITEM_DEPOSIT_UNIT->value, true) * (float) $item->get_quantity();
        }

        return round($total, wc_get_price_decimals());
    }

    public static function orderSeparateFeeTotal(\WC_Order $order): float
    {
        $total = 0.0;
        foreach ($order->get_fees() as $item) {
            if ($item instanceof \WC_Order_Item_Fee && $item->get_meta(OrderMeta::DEPOSIT_FEE_ITEM->value, true) === '1') {
                $total += (float) $item->get_total() + (float) $item->get_total_tax();
            }
        }

        return round($total, wc_get_price_decimals());
    }

    public static function orderDepositTotal(\WC_Order $order): float
    {
        return self::orderSeparateFeeTotal($order) + self::orderIncludedTotal($order);
    }

    public static function cartDepositTotal(\WC_Cart $cart): float
    {
        return self::mode() === DepositMode::Off ? 0.0 : self::cartTotal($cart);
    }

    private static function feeName(): string
    {
        return __('Statiegeld', 'minomarkt');
    }

    private static function mode(): DepositMode
    {
        return OptionsRepository::instance()->shopping()->depositMode();
    }

    private static function unitAmount(int $productId): float
    {
        return self::depositClass($productId)->amount();
    }

    private static function depositClass(int $productId): DepositClass
    {
        return Product::find($productId)?->depositClass() ?? DepositClass::None;
    }
}
