<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final class OrderEmailTables
{
    private const string BILLING = 'billing';

    private const string SHIPPING = 'shipping';

    /**
     * @param array<string, mixed> $args
     * @return array<string, mixed>
     */
    public static function details(\WC_Order $order, array $args): array
    {
        $sentToAdmin = (bool) ($args['sent_to_admin'] ?? false);
        $email = $args['email'] ?? null;
        $customerNote = (string) $order->get_customer_note();

        $heading = (string) apply_filters('woocommerce_email_order_details_heading', __('Overzicht van de bestelling', 'minomarkt'), $order, $email);
        $showNumber = (bool) apply_filters('woocommerce_email_display_order_number', true, $order, $email);

        return self::heading($order, $sentToAdmin, $heading, $showNumber) + [
            'before_table' => self::hook('woocommerce_email_before_order_table', $order, $sentToAdmin, false, $email),
            'items_html' => wc_get_email_order_items($order, [
                'show_sku' => $sentToAdmin,
                'show_image' => true,
                'plain_text' => false,
                'sent_to_admin' => $sentToAdmin,
            ]),
            'totals' => OrderEmailTotal::forOrder($order),
            'order_note_html' => $customerNote !== ''
                ? wp_kses(nl2br((string) wc_wptexturize_order_note($customerNote)), ['br' => []])
                : '',
            'after_table' => self::hook('woocommerce_email_after_order_table', $order, $sentToAdmin, false, $email),
        ];
    }

    /**
     * @return array<string, string>
     */
    public static function heading(\WC_Order $order, bool $sentToAdmin, string $heading, bool $showNumber): array
    {
        $createdAt = $order->get_date_created();

        return [
            'overview_heading' => $heading,
            'order_label' => $showNumber ? sprintf(__('Bestelling #%s', 'minomarkt'), $order->get_order_number()) : '',
            'order_url' => $sentToAdmin ? $order->get_edit_order_url() : '',
            'order_date' => $createdAt instanceof \WC_DateTime ? wc_format_datetime($createdAt) : '',
        ];
    }

    /**
     * @param array<string, mixed> $args
     * @return array{items: list<OrderEmailItem>}
     */
    public static function items(\WC_Order $order, array $args): array
    {
        $items = [];
        $orderItems = $args['items'] ?? [];
        $lines = OrderEmailLines::of($order);
        foreach ($lines->sorted(is_array($orderItems) ? $orderItems : []) as $item) {
            if (!apply_filters('woocommerce_order_item_visible', true, $item)) {
                continue;
            }

            $items[] = OrderEmailItem::fromOrderItem(
                $item,
                $order,
                (bool) ($args['show_sku'] ?? false),
                (bool) ($args['show_image'] ?? false),
                (bool) ($args['show_purchase_note'] ?? false),
                isInPackage: $lines->isInPackage($item),
                package: $lines->packageBefore($item),
            );
        }

        return ['items' => $items];
    }

    /**
     * @param array<string, mixed> $args
     * @return array{addresses: list<OrderEmailAddress>}
     */
    public static function addresses(\WC_Order $order, array $args): array
    {
        $sentToAdmin = (bool) ($args['sent_to_admin'] ?? false);
        $billing = (string) $order->get_formatted_billing_address();
        $addresses = [new OrderEmailAddress(
            __('Factuuradres', 'minomarkt'),
            wp_kses_post($billing !== '' ? $billing : esc_html__('Niet ingevuld', 'minomarkt')),
            (string) $order->get_billing_phone(),
            (string) $order->get_billing_email(),
            self::hook('woocommerce_email_customer_address_section', self::BILLING, $order, $sentToAdmin, false),
        )];

        $shipping = (string) $order->get_formatted_shipping_address();
        if (!wc_ship_to_billing_address_only() && $order->needs_shipping_address() && $shipping !== '') {
            $addresses[] = new OrderEmailAddress(
                __('Verzendadres', 'minomarkt'),
                wp_kses_post($shipping),
                (string) $order->get_shipping_phone(),
                '',
                self::hook('woocommerce_email_customer_address_section', self::SHIPPING, $order, $sentToAdmin, false),
            );
        }

        return ['addresses' => $addresses];
    }

    /**
     * @param non-empty-string $action
     */
    public static function hook(string $action, mixed ...$args): string
    {
        return MailMarkup::capture(static function () use ($action, $args): void {
            do_action($action, ...array_values($args));
        });
    }
}
