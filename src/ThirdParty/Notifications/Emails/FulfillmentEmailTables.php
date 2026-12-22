<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\ThirdParty\Notifications\Emails\Reading\MailRow;
use Automattic\WooCommerce\Admin\Features\Fulfillments\Fulfillment;
use Automattic\WooCommerce\Admin\Features\Fulfillments\FulfillmentUtils;

final class FulfillmentEmailTables
{
    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    public static function mail(\WC_Order $order, array $args): array
    {
        $hookArgs = [$order, $args['fulfillment'] ?? null, $args['sent_to_admin'] ?? false, $args['plain_text'] ?? false, $args['email'] ?? null];
        $note = is_scalar($args['customer_note'] ?? null) ? trim((string) $args['customer_note']) : '';

        return [
            'order_details' => OrderEmailTables::hook('woocommerce_email_fulfillment_details', ...$hookArgs),
            'order_meta' => OrderEmailTables::hook('woocommerce_email_fulfillment_meta', ...$hookArgs),
            'customer_note_html' => $note !== '' ? wp_kses_post(nl2br(make_clickable(wptexturize($note)))) : '',
        ];
    }

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    public static function details(\WC_Order $order, array $args): array
    {
        $fulfillment = $args['fulfillment'] ?? null;
        if (!$fulfillment instanceof Fulfillment) {
            throw new \InvalidArgumentException('A shipment mail needs a fulfillment.');
        }

        $sentToAdmin = (bool) ($args['sent_to_admin'] ?? false);
        $hookArgs = [$order, $fulfillment, $sentToAdmin, false, $args['email'] ?? null];
        $number = (string) $fulfillment->get_meta('_tracking_number');
        $provider = FulfillmentUtils::get_provider_display_name($fulfillment);

        return OrderEmailTables::heading($order, $sentToAdmin, __('Fulfillment summary', 'woocommerce'), true) + [
            'is_deleted' => $fulfillment->get_date_deleted() !== null,
            'tracking_rows' => [
                ...($number !== '' ? [new MailRow(__('Tracking Number', 'woocommerce') . ':', $number)] : []),
                ...($provider !== '' ? [new MailRow(__('Shipment Provider', 'woocommerce') . ':', $provider)] : []),
            ],
            'tracking_url' => (string) $fulfillment->get_meta('_tracking_url'),
            'orders_url' => wc_get_account_endpoint_url('orders'),
            'before_table' => OrderEmailTables::hook('woocommerce_email_before_fulfillment_table', ...$hookArgs),
            'items_html' => wc_get_email_fulfillment_items($order, $fulfillment, [
                'show_sku' => $sentToAdmin,
                'show_image' => true,
                'plain_text' => false,
                'sent_to_admin' => $sentToAdmin,
            ]),
            'after_table' => OrderEmailTables::hook('woocommerce_email_after_fulfillment_table', ...$hookArgs),
        ];
    }

    /**
     * @param array<string, mixed> $args
     * @return array{items: list<OrderEmailItem>}
     */
    public static function items(\WC_Order $order, array $args): array
    {
        $items = [];
        $shipped = $args['items'] ?? [];
        foreach (is_array($shipped) ? $shipped : [] as $line) {
            $item = is_object($line) ? ($line->item ?? null) : null;
            if (!$item instanceof \WC_Order_Item_Product || !apply_filters('woocommerce_order_item_visible', true, $item)) {
                continue;
            }

            $items[] = OrderEmailItem::fromOrderItem(
                $item,
                $order,
                (bool) ($args['show_sku'] ?? false),
                (bool) ($args['show_image'] ?? false),
                (bool) ($args['show_purchase_note'] ?? false),
                (int) ($line->qty ?? 0),
            );
        }

        return ['items' => $items];
    }
}
