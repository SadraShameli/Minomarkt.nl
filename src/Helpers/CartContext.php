<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Product\Product;
use App\ThirdParty\Analytics\Ga4Item;
use App\ThirdParty\Bundle\BundleCart;
use App\ThirdParty\Pickup\SlotEngine;
use App\ThirdParty\Woo\DepositFee;
use App\ThirdParty\Woo\ProductOptions\OptionAttributes;
use App\ThirdParty\Woo\ProductOptions\ProductOptionsPipeline;

final class CartContext
{
    /**
     * @return array{
     *     items: array<int, array<string, mixed>>,
     *     rows: array<int, array{type: string, token: string, title: string, savingsHtml: string, items: array<int, array<string, mixed>>, analytics: array{item_id: string, item_name: string, price: float, quantity: int}|null}>,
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
     *     crossSells: array<int, \WC_Product>,
     *     loyalty: array{programEnabled: bool, isMember: bool, balance: int, balanceValueHtml: string, earnPoints: int, earnValueHtml: string, pointsToReward: int, rewardPoints: int, rewardValueHtml: string, progressPercent: int, canRedeem: bool, redeemValueHtml: string, redeemApplied: bool, redeemCode: string, accountUrl: string},
     *     nextPickupLabel: string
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

        $items = self::buildItems($cart);
        $summary = CartSummary::fromCart($cart);

        return [
            'items' => $items,
            'rows' => self::buildRows($items, $cart),
            'count' => $summary->count,
            'subtotalHtml' => $summary->subtotalHtml,
            'subtotalRaw' => (float) $cart->get_subtotal(),
            'taxLines' => self::buildTaxLines($cart),
            'coupons' => self::buildCoupons($cart),
            'discountHtml' => $discountTotal > 0 ? (string) wc_price(-$discountTotal) : '',
            'fees' => array_map(static fn (FeeView $f): array => $f->toArray(), FeeView::fromCart($cart)),
            'depositIncludedHtml' => self::buildDepositIncludedHtml($cart),
            'totalHtml' => $summary->totalHtml,
            'totalRaw' => (float) $cart->get_total('edit'),
            'isEmpty' => $isEmpty,
            'crossSells' => self::buildCrossSells($cart),
            'loyalty' => LoyaltySummary::forCart($cart)->toArray(),
            'nextPickupLabel' => $isEmpty ? '' : self::buildNextPickupLabel(),
        ];
    }

    private static function loadFees(\WC_Cart $cart): void
    {
        if ($cart->get_fees() === [] && (float) $cart->get_fee_total() !== 0.0) {
            $cart->calculate_totals();
        }
    }

    private static function buildDepositIncludedHtml(\WC_Cart $cart): string
    {
        $total = DepositFee::cartIncludedTotal($cart);

        return $total > 0 ? (string) wc_price($total) : '';
    }

    private static function buildNextPickupLabel(): string
    {
        $start = (new SlotEngine(OptionsRepository::instance()))->nextAvailableSlotStart();
        if ($start === null) {
            return __('Geen tijden beschikbaar. Neem contact op.', 'minomarkt');
        }

        return sprintf(__('Eerstvolgende afhaaltijd: %s', 'minomarkt'), (string) wp_date('l j F · H:i', $start->getTimestamp()));
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private static function buildItems(\WC_Cart $cart): array
    {
        $items = [];

        foreach ($cart->get_cart() as $key => $item) {
            $items[] = CartItemView::fromCartItem((string) $key, $item, 'medium')->toContextArray();
        }

        return $items;
    }

    /**
     * @param array<int, array<string, mixed>> $items
     * @return array<int, array{type: string, token: string, title: string, savingsHtml: string, items: array<int, array<string, mixed>>, analytics: array{item_id: string, item_name: string, price: float, quantity: int}|null}>
     */
    private static function buildRows(array $items, \WC_Cart $cart): array
    {
        $groups = BundleCart::computeGroups($cart);
        $rows = [];

        $count = count($items);
        $i = 0;

        while ($i < $count) {
            $item = $items[$i];
            $bundle = $item['bundle'] ?? null;
            $token = is_array($bundle) ? (string) ($bundle['token'] ?? '') : '';

            if ($token === '') {
                $rows[] = [
                    'type' => 'item',
                    'token' => '',
                    'title' => '',
                    'savingsHtml' => '',
                    'items' => [$item],
                    'analytics' => null,
                ];
                $i++;
                continue;
            }

            $title = is_array($bundle) ? (string) ($bundle['title'] ?? '') : '';
            $runItems = [];
            while ($i < $count) {
                $next = $items[$i];
                $nextBundle = $next['bundle'] ?? null;
                $nextToken = is_array($nextBundle) ? (string) ($nextBundle['token'] ?? '') : '';
                if ($nextToken !== $token) {
                    break;
                }
                $runItems[] = $next;
                $i++;
            }

            $discount = $groups[$token]['discount'] ?? 0.0;
            $bundleTotal = array_sum(array_map(
                static fn (array $runItem): float => (float) $runItem['analytics']['price'] * (int) $runItem['analytics']['quantity'],
                $runItems,
            )) - $discount;
            $rows[] = [
                'type' => 'bundle',
                'token' => $token,
                'title' => $title,
                'savingsHtml' => $discount > 0 ? (string) wc_price($discount) : '',
                'items' => $runItems,
                'analytics' => (new Ga4Item(Ga4Item::bundleId((int) $bundle['id']), $title, round($bundleTotal, wc_get_price_decimals()), 1))->toArray(),
            ];
        }

        return $rows;
    }

    /**
     * @param array<string, mixed> $item
     * @return array<int, array{label: string, value: string, deltaHtml: string}>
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
                $attributes[] = ['label' => $label, 'value' => $value, 'deltaHtml' => ''];
            }
        }

        $selections = $item[ProductOptionsPipeline::CART_META_KEY] ?? null;
        if (is_array($selections)) {
            $attributes = array_merge($attributes, OptionAttributes::group($selections));
        }

        $preorder = Product::from($product)->preorder();
        if ($preorder !== null) {
            $attributes[] = ['label' => __('Afhalen op', 'minomarkt'), 'value' => $preorder->pickupLabel(), 'deltaHtml' => ''];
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
                'label' => (string) $tax->label,
                'amount' => (string) $tax->formatted_amount,
            ];
        }

        return $lines;
    }

    /**
     * @return array<int, \WC_Product>
     */
    private static function buildCrossSells(\WC_Cart $cart): array
    {
        $ids = $cart->get_cross_sells();
        if ($ids === []) {
            return [];
        }

        $products = [];
        foreach ($ids as $id) {
            $product = wc_get_product((int) $id);
            if ($product instanceof \WC_Product && $product->is_visible()) {
                $products[] = $product;
            }
        }

        return $products;
    }

    /**
     * @return array{items: array<int, array<string, mixed>>, rows: array<int, array{type: string, token: string, title: string, savingsHtml: string, items: array<int, array<string, mixed>>, analytics: array{item_id: string, item_name: string, price: float, quantity: int}|null}>, count: int, subtotalHtml: string, subtotalRaw: float, taxLines: array<int, array{label: string, amount: string}>, coupons: array<int, array{code: string, label: string, discountHtml: string}>, discountHtml: string, fees: array<int, array{label: string, amountHtml: string, isDiscount: bool}>, depositIncludedHtml: string, totalHtml: string, totalRaw: float, isEmpty: bool, crossSells: array<int, \WC_Product>, loyalty: array{programEnabled: bool, isMember: bool, balance: int, balanceValueHtml: string, earnPoints: int, earnValueHtml: string, pointsToReward: int, rewardPoints: int, rewardValueHtml: string, progressPercent: int, canRedeem: bool, redeemValueHtml: string, redeemApplied: bool, redeemCode: string, accountUrl: string}, nextPickupLabel: string}
     */
    private static function emptyContext(): array
    {
        return [
            'items' => [],
            'rows' => [],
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
            'crossSells' => [],
            'loyalty' => LoyaltySummary::disabled()->toArray(),
            'nextPickupLabel' => '',
        ];
    }
}
