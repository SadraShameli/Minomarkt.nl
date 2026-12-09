<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use App\Order\OrderMeta;
use App\ThirdParty\Account\Sections\OrdersSection;
use App\ThirdParty\Woo\DepositFee;
use App\ThirdParty\Woo\ProductOptions\OptionAttributes;

final class OrderReceiptContext
{
    /**
     * @return array{
     *     number: string,
     *     dateCreated: string,
     *     subtotalHtml: string,
     *     totalHtml: string,
     *     pickupSlot: string,
     *     pickupNotes: string,
     *     items: array<int, array{name: string, image: string, qty: int, unitPriceHtml: string, lineSubtotalHtml: string, attributes: array<int, array{label: string, value: string, deltaHtml: string}>}>,
     *     coupons: array<int, array{code: string, label: string, discountHtml: string}>,
     *     fees: array<int, array{label: string, amountHtml: string, isDiscount: bool}>,
     *     depositIncludedHtml: string,
     *     taxLines: array<int, array{label: string, amount: string}>,
     *     ordersUrl: string
     * }
     */
    public static function build(\WC_Order $order): array
    {
        $includeTax    = TaxDisplay::ordersIncludeTax();
        $orderSubtotal = 0.0;
        $items         = [];
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }
            $product  = $item->get_product();
            $imageId  = $product instanceof \WC_Product ? (int) $product->get_image_id() : 0;
            $imageUrl = $imageId > 0
                ? (string) wp_get_attachment_image_url($imageId, 'medium')
                : (string) wc_placeholder_img_src('medium');
            $qty      = (int) $item->get_quantity();
            $subtotal = (float) $order->get_line_subtotal($item, $includeTax, false);
            $orderSubtotal += $subtotal;
            $items[]  = [
                'name'             => (string) $item->get_name(),
                'image'            => $imageUrl,
                'qty'              => $qty,
                'unitPriceHtml'    => wc_price($qty > 0 ? $subtotal / $qty : 0.0),
                'lineSubtotalHtml' => wc_price($subtotal),
                'attributes'       => self::buildItemAttributes($item),
            ];
        }

        $coupons = array_map(static fn (CouponView $c): array => $c->toArray(), CouponView::fromOrder($order));
        $fees    = array_map(static fn (FeeView $f): array => $f->toArray(), FeeView::fromOrder($order));
        $deposit = DepositFee::orderIncludedTotal($order);

        $taxLines = [];
        foreach ($order->get_tax_totals() as $tax) {
            $taxLines[] = [
                'label'  => $tax->label,
                'amount' => wc_price((float) $tax->amount),
            ];
        }

        return [
            'number'      => $order->get_order_number(),
            'dateCreated' => (string) wp_date('j F Y · H:i', (int) $order->get_date_created()?->getTimestamp()),
            'subtotalHtml' => wc_price($orderSubtotal),
            'totalHtml'   => $order->get_formatted_order_total(),
            'pickupSlot'  => self::formatPickupSlot($order),
            'pickupNotes' => Order::from($order)->customerNote(),
            'items'       => $items,
            'coupons'     => $coupons,
            'fees'        => $fees,
            'depositIncludedHtml' => $deposit > 0 ? wc_price($deposit) : '',
            'taxLines'    => $taxLines,
            'ordersUrl'   => (int) $order->get_customer_id() > 0
                ? trailingslashit((string) wc_get_page_permalink('myaccount')) . OrdersSection::SLUG . '/'
                : '',
        ];
    }

    /**
     * @return array<int, array{label: string, value: string, deltaHtml: string}>
     */
    private static function buildItemAttributes(\WC_Order_Item_Product $item): array
    {
        $attributes = OptionAttributes::fromFormattedMeta($item);

        $selections = $item->get_meta(OrderMeta::ITEM_OPTIONS->value, true);
        if (is_array($selections)) {
            $attributes = array_merge($attributes, OptionAttributes::group($selections));
        }

        return $attributes;
    }

    private static function formatPickupSlot(\WC_Order $order): string
    {
        return Order::from($order)->slotLabel();
    }
}
