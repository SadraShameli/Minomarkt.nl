<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Pages\PageLink;
use App\Product\Product;
use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Analytics\Ga4Items;
use App\ThirdParty\Bundle\BundleCart;
use App\ThirdParty\Bundle\BundleDiscount;
use App\ThirdParty\Bundle\BundleReference;
use App\ThirdParty\Bundle\CartPackage;
use App\ThirdParty\Pickup\PreorderCart;
use App\ThirdParty\Pickup\SlotEngine;
use App\ThirdParty\Woo\CartAdditions;
use App\ThirdParty\Woo\DepositFee;
use App\ThirdParty\Woo\ProductOptions\DishChoice;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

/**
 * @phpstan-type CartRow array{type: string, token: string, keys: list<string>, title: string, quantity: int, unitPriceHtml: string, savingsHtml: string, totalHtml: string, items: list<CartItemView>, analytics: array{item_id: string, item_name: string, price: float, quantity: int}|null, change: CartLineChange|null}
 */
final class CartContext
{
    private const string PHOTO_SIZE = 'medium';

    private const string CLOCK = 'line/clock';

    /**
     * @return array{
     *     rows: list<CartRow>,
     *     fingerprint: string,
     *     count: int,
     *     subtotalHtml: string,
     *     subtotalRaw: float,
     *     taxLines: array<int, array{label: string, amount: string}>,
     *     coupons: array<int, array{code: string, label: string, discountHtml: string}>,
     *     discountHtml: string,
     *     fees: array<int, array{label: string, amountHtml: string, isDiscount: bool}>,
     *     depositIncludedHtml: string,
     *     totalHtml: string,
     *     totalRaw: float,
     *     isEmpty: bool,
     *     loyalty: array{programEnabled: bool, isMember: bool, balance: int, balanceValueHtml: string, earnPoints: int, earnValueHtml: string, pointsToReward: int, rewardPoints: int, rewardValueHtml: string, progressPercent: int, canRedeem: bool, redeemValueHtml: string, redeemApplied: bool, redeemCode: string, accountUrl: string},
     *     facts: list<OrderFact>,
     *     analytics: array{value: float, items: list<array{item_id: string, item_name: string, price: float, quantity: int}>}|null
     * }
     */
    public static function build(): array
    {
        if (!function_exists('WC')) {
            return self::emptyContext();
        }

        $cart = WC()->cart;
        if (!$cart instanceof \WC_Cart) {
            return self::emptyContext();
        }
        $isEmpty = $cart->is_empty();
        self::loadFees($cart);

        $discountTotal = CouponView::cartDiscountTotal($cart);

        $summary = CartSummary::fromCart($cart);

        return [
            'rows' => self::buildRows($cart),
            'fingerprint' => hash('xxh128', (string) wp_json_encode(CartAdditions::quantities($cart))),
            'count' => $summary->count,
            'subtotalHtml' => $summary->subtotalHtml,
            'subtotalRaw' => (float) $cart->get_subtotal(),
            'taxLines' => self::buildTaxLines($cart),
            'coupons' => self::buildCoupons($cart),
            'discountHtml' => $discountTotal > 0 ? (string) wc_price(-$discountTotal) : '',
            'fees' => self::buildFees($cart),
            'depositIncludedHtml' => self::buildDepositIncludedHtml($cart),
            'totalHtml' => $summary->totalHtml,
            'totalRaw' => (float) $cart->get_total('edit'),
            'isEmpty' => $isEmpty,
            'loyalty' => LoyaltySummary::forCart($cart)->toArray(),
            'facts' => $isEmpty ? [] : self::buildFacts($cart),
            'analytics' => Ga4Items::fromCart($cart)->basket(),
        ];
    }

    private static function loadFees(\WC_Cart $cart): void
    {
        if ($cart->get_fees() === [] && (float) $cart->get_fee_total() !== 0.0) {
            $cart->calculate_totals();
        }
    }

    /**
     * @return array<int, array{label: string, amountHtml: string, isDiscount: bool}>
     */
    private static function buildFees(\WC_Cart $cart): array
    {
        $fees = array_filter(FeeView::fromCart($cart), static fn (FeeView $fee): bool => !BundleDiscount::isLabel($fee->label));

        return array_map(static fn (FeeView $fee): array => $fee->toArray(), array_values($fees));
    }

    private static function buildDepositIncludedHtml(\WC_Cart $cart): string
    {
        $total = DepositFee::cartIncludedTotal($cart);

        return $total > 0 ? (string) wc_price($total) : '';
    }

    /**
     * @return list<OrderFact>
     */
    private static function buildFacts(\WC_Cart $cart): array
    {
        $pickup = self::pickupFact($cart);

        return [
            ...($pickup !== null ? [$pickup] : []),
            ...(OptionsRepository::instance()->shopping()->showsPickupNote() ? [new OrderFact('line/check', __('Geen servicekosten bij afhalen', 'minomarkt'))] : []),
        ];
    }

    private static function pickupFact(\WC_Cart $cart): ?OrderFact
    {
        $preorders = PreorderCart::fromCart($cart);
        if ($preorders->isPreorder()) {
            $preorder = $preorders->preorder();

            return $preorder !== null ? new OrderFact(self::CLOCK, sprintf(__('Afhalen op %s', 'minomarkt'), $preorder->pickupLabel())) : null;
        }

        $start = (new SlotEngine(OptionsRepository::instance()))->nextAvailableSlotStart();
        if ($start === null) {
            return new OrderFact(self::CLOCK, __('Geen tijden beschikbaar.', 'minomarkt'), new PageLink(__('Neem contact op.', 'minomarkt'), ContactChannels::contactUrl()));
        }

        return new OrderFact(self::CLOCK, sprintf(__('Eerstvolgende afhaaltijd: %s', 'minomarkt'), (string) wp_date('l j F · H:i', $start->getTimestamp())));
    }

    /**
     * @return list<CartRow>
     */
    private static function buildRows(\WC_Cart $cart): array
    {
        $packages = CartPackage::inCart($cart);
        $savings = BundleCart::computeGroups($cart);
        $rows = [];

        foreach ($cart->get_cart() as $key => $item) {
            $token = BundleReference::inItem($item)->token ?? '';
            if ($token === '') {
                $rows[] = self::dishRow(CartItemView::fromCartItem((string) $key, $item, self::PHOTO_SIZE), CartLineChange::ofDish($item));
            } elseif (isset($packages[$token])) {
                $rows[] = self::packageRow($token, $packages[$token], $savings[$token]['discount'] ?? 0.0);
                unset($packages[$token]);
            }
        }

        return $rows;
    }

    /**
     * @return CartRow
     */
    private static function dishRow(CartItemView $dish, ?CartLineChange $change): array
    {
        return [
            'type' => 'item',
            'token' => '',
            'keys' => [$dish->key],
            'title' => '',
            'quantity' => (int) $dish->qty,
            'unitPriceHtml' => $dish->unitPriceHtml,
            'savingsHtml' => '',
            'totalHtml' => $dish->lineSubtotalHtml,
            'items' => [$dish],
            'analytics' => null,
            'change' => $change,
        ];
    }

    /**
     * @return CartRow
     */
    private static function packageRow(string $token, CartPackage $package, float $savings): array
    {
        $quantity = $package->quantity();
        $savings = round($savings, wc_get_price_decimals());
        $dishes = [];
        foreach ($package->firstCopy() as $key => $item) {
            $dishes[] = CartItemView::fromCartItem($key, $item, self::PHOTO_SIZE)->times($quantity);
        }
        $unitPrice = $package->unitPrice($savings);

        return [
            'type' => 'bundle',
            'token' => $token,
            'keys' => $package->keysOfLast($quantity),
            'title' => $package->title,
            'quantity' => $quantity,
            'unitPriceHtml' => (string) wc_price($unitPrice),
            'savingsHtml' => $savings > 0 ? (string) wc_price($savings * $quantity) : '',
            'totalHtml' => (string) wc_price($unitPrice * $quantity),
            'items' => $dishes,
            'analytics' => Ga4Item::fromPackage($package, $savings, $quantity)->toArray(),
            'change' => CartLineChange::ofPackage($package),
        ];
    }

    /**
     * @param array<string, mixed> $item
     * @return list<DishChoice>
     */
    public static function buildItemAttributes(array $item, \WC_Product $product): array
    {
        $attributes = [];

        if (!empty($item['variation']) && is_array($item['variation'])) {
            foreach ($item['variation'] as $rawKey => $rawValue) {
                $label = self::resolveVariationLabel($product, (string) $rawKey);
                $value = self::resolveVariationValue($product, (string) $rawKey, (string) $rawValue);
                if ($label === '' || $value === '') {
                    continue;
                }
                $attributes[] = DishChoice::of($label, $value);
            }
        }

        $selections = $item[ProductOptionsPipeline::CART_META_KEY] ?? null;
        if (is_array($selections)) {
            $attributes = array_merge($attributes, DishChoice::listOf($selections));
        }

        $preorder = Product::from($product)->preorder();
        if ($preorder !== null) {
            $attributes[] = DishChoice::labelled(__('Afhalen op', 'minomarkt'), $preorder->pickupLabel());
        }

        return $attributes;
    }

    private static function resolveVariationLabel(\WC_Product $product, string $rawKey): string
    {
        $taxonomy = str_starts_with($rawKey, 'attribute_') ? substr($rawKey, 10) : $rawKey;
        if ($taxonomy === '') {
            return '';
        }

        if (taxonomy_exists($taxonomy)) {
            return (string) wc_attribute_label($taxonomy, $product);
        }

        return (string) wc_attribute_label($taxonomy, $product);
    }

    private static function resolveVariationValue(\WC_Product $product, string $rawKey, string $rawValue): string
    {
        if ($rawValue === '') {
            return '';
        }
        $taxonomy = str_starts_with($rawKey, 'attribute_') ? substr($rawKey, 10) : $rawKey;
        if ($taxonomy !== '' && taxonomy_exists($taxonomy)) {
            $term = get_term_by('slug', $rawValue, $taxonomy);
            if ($term instanceof \WP_Term) {
                return $term->name;
            }
        }

        return $rawValue;
    }

    /**
     * @return array<int, array{code: string, label: string, discountHtml: string}>
     */
    private static function buildCoupons(\WC_Cart $cart): array
    {
        return array_map(static fn (CouponView $c): array => $c->toArray(), CouponView::fromCart($cart));
    }

    /**
     * @return array<int, array{label: string, amount: string}>
     */
    public static function buildTaxLines(\WC_Cart $cart): array
    {
        if (!wc_tax_enabled()) {
            return [];
        }

        $lines = [];
        foreach ($cart->get_tax_totals() as $tax) {
            $lines[] = [
                'label' => TaxDisplay::includedLabel((string) $tax->label),
                'amount' => (string) $tax->formatted_amount,
            ];
        }

        return $lines;
    }


    /**
     * @return array{rows: list<CartRow>, fingerprint: string, count: int, subtotalHtml: string, subtotalRaw: float, taxLines: array<int, array{label: string, amount: string}>, coupons: array<int, array{code: string, label: string, discountHtml: string}>, discountHtml: string, fees: array<int, array{label: string, amountHtml: string, isDiscount: bool}>, depositIncludedHtml: string, totalHtml: string, totalRaw: float, isEmpty: bool, loyalty: array{programEnabled: bool, isMember: bool, balance: int, balanceValueHtml: string, earnPoints: int, earnValueHtml: string, pointsToReward: int, rewardPoints: int, rewardValueHtml: string, progressPercent: int, canRedeem: bool, redeemValueHtml: string, redeemApplied: bool, redeemCode: string, accountUrl: string}, facts: list<OrderFact>, analytics: null}
     */
    private static function emptyContext(): array
    {
        return [
            'rows' => [],
            'fingerprint' => '',
            'count' => 0,
            'subtotalHtml' => '',
            'subtotalRaw' => 0.0,
            'taxLines' => [],
            'coupons' => [],
            'discountHtml' => '',
            'fees' => [],
            'depositIncludedHtml' => '',
            'totalHtml' => '',
            'totalRaw' => 0.0,
            'isEmpty' => true,
            'loyalty' => LoyaltySummary::disabled()->toArray(),
            'facts' => [],
            'analytics' => null,
        ];
    }
}
