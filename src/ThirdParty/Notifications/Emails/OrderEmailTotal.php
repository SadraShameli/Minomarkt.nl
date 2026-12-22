<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

final readonly class OrderEmailTotal
{
    private const string TYPE_TOTAL = 'total';

    private const string TYPE_SHIPPING = 'shipping';

    public function __construct(
        public string $labelHtml,
        public string $valueHtml,
        public bool $isTotal,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function forOrder(\WC_Order $order): array
    {
        add_filter('woocommerce_order_shipping_to_display_shipped_via', '__return_false');
        $rows = $order->get_order_item_totals();
        remove_filter('woocommerce_order_shipping_to_display_shipped_via', '__return_false');

        return array_values(array_map(static fn (array $row): self => self::fromRow($row, $order), $rows));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function fromRow(array $row, \WC_Order $order): self
    {
        $type = $row['type'] ?? '';
        $meta = (string) ($row['meta'] ?? '');
        $value = (string) ($row['value'] ?? '');

        if (
            $type === self::TYPE_SHIPPING
            && $value === $meta
            && (bool) apply_filters('woocommerce_email_order_shipping_show_free_label', $order->has_shipping_method('free_shipping'), $order)
        ) {
            $value = __('Free!', 'woocommerce');
        }

        return new self(
            MailMarkup::inline(trim((string) ($row['label'] ?? '') . ' ' . $meta)),
            MailMarkup::inline($value),
            $type === self::TYPE_TOTAL,
        );
    }
}
