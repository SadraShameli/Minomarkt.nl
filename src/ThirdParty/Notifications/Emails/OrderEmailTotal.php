<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Helpers\PackageFeeOrder;

final readonly class OrderEmailTotal
{
    private const string TYPE_TOTAL = 'total';

    private const string TYPE_SHIPPING = 'shipping';

    private const string FEE_KEY = 'fee_';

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

        return array_values(array_map(static fn (array $row): self => self::fromRow($row, $order), self::inPackageOrder($rows, $order)));
    }

    /**
     * @param array<string, array<string, mixed>> $rows
     * @return array<string, array<string, mixed>>
     */
    private static function inPackageOrder(array $rows, \WC_Order $order): array
    {
        $fees = array_filter($rows, static fn (string $key): bool => str_starts_with($key, self::FEE_KEY), ARRAY_FILTER_USE_KEY);
        $sorted = PackageFeeOrder::ofOrder($order)->sorted($fees, static fn (array $row): string => rtrim((string) ($row['label'] ?? ''), ':'));

        return array_replace($rows, array_combine(array_keys($fees), $sorted));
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
            $value = __('Gratis', 'minomarkt');
        }

        return new self(
            MailMarkup::inline(trim((string) ($row['label'] ?? '') . ' ' . $meta)),
            MailMarkup::inline($value),
            $type === self::TYPE_TOTAL,
        );
    }
}
