<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\Helpers\HtmlText;
use App\Helpers\OrderAmounts;

final readonly class OrderEmailTotal
{
    private const string TYPE_TOTAL = 'total';

    private const string TYPE_SHIPPING = 'shipping';

    private const string SUBTOTAL_KEY = 'cart_subtotal';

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

        return array_values(array_map(static fn (array $row): self => self::fromRow($row, $order), self::asOnSite($rows, OrderAmounts::of($order))));
    }

    /**
     * @param array<string, array<string, mixed>> $rows
     * @return array<string, array<string, mixed>>
     */
    private static function asOnSite(array $rows, OrderAmounts $amounts): array
    {
        $shownFees = array_map(HtmlText::plain(...), array_column($amounts->fees, 'label'));
        if (isset($rows[self::SUBTOTAL_KEY])) {
            $rows[self::SUBTOTAL_KEY]['value'] = $amounts->subtotalHtml;
        }

        return array_filter(
            $rows,
            static fn (array $row, string $key): bool => !str_starts_with($key, self::FEE_KEY)
                || in_array(rtrim(HtmlText::plain((string) ($row['label'] ?? '')), ':'), $shownFees, true),
            ARRAY_FILTER_USE_BOTH,
        );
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
