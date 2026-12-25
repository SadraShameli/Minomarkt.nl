<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails;

use App\ThirdParty\Account\View\OrderPackageView;

final readonly class OrderEmailItem
{
    public function __construct(
        public string $nameHtml,
        public string $sku,
        public string $metaHtml,
        public string $quantityHtml,
        public string $subtotalHtml,
        public string $photoUrl,
        public string $purchaseNoteHtml,
        public bool $isInPackage = false,
        public ?OrderPackageView $package = null,
    ) {
    }

    public static function fromOrderItem(
        \WC_Order_Item_Product $item,
        \WC_Order $order,
        bool $showSku,
        bool $showPhoto,
        bool $showPurchaseNote,
        ?int $shippedQuantity = null,
        bool $isInPackage = false,
        ?OrderPackageView $package = null,
    ): self {
        $product = $item->get_product();
        $product = $product instanceof \WC_Product ? $product : null;
        $purchaseNote = $showPurchaseNote ? (string) $product?->get_purchase_note() : '';

        return new self(
            nameHtml: MailMarkup::inline((string) apply_filters('woocommerce_order_item_name', $item->get_name(), $item, false)),
            sku: $showSku ? (string) $product?->get_sku() : '',
            metaHtml: self::meta($item, $order),
            quantityHtml: $shippedQuantity !== null ? '&times;' . $shippedQuantity : self::quantity($item, $order),
            subtotalHtml: MailMarkup::inline($order->get_formatted_line_subtotal($item)),
            photoUrl: $showPhoto && $product !== null ? MailPhoto::forProduct($product) : '',
            purchaseNoteHtml: $purchaseNote !== '' ? wp_kses_post(wpautop(do_shortcode($purchaseNote))) : '',
            isInPackage: $isInPackage,
            package: $package,
        );
    }

    private static function meta(\WC_Order_Item_Product $item, \WC_Order $order): string
    {
        $itemId = $item->get_id();
        $before = MailMarkup::withoutEdgeBreaks(OrderEmailTables::hook('woocommerce_order_item_meta_start', $itemId, $item, $order, false));
        $options = MailMarkup::inline((string) wc_display_item_meta($item, [
            'before' => '',
            'after' => '',
            'separator' => '<br>',
            'echo' => false,
            'label_before' => '',
            'label_after' => ': ',
        ]));
        $after = OrderEmailTables::hook('woocommerce_order_item_meta_end', $itemId, $item, $order, false);

        return implode('<br>', array_filter([$before, $options], static fn (string $html): bool => $html !== '')) . $after;
    }

    private static function quantity(\WC_Order_Item_Product $item, \WC_Order $order): string
    {
        $ordered = $item->get_quantity();
        $refunded = (int) $order->get_qty_refunded_for_item($item->get_id());
        $display = $refunded !== 0
            ? sprintf('<del>%s</del> <ins>%s</ins>', esc_html((string) $ordered), esc_html((string) ($ordered + $refunded)))
            : esc_html((string) $ordered);
        $quantity = (string) apply_filters('woocommerce_email_order_item_quantity', $display, $item);

        return $quantity !== '' ? '&times;' . MailMarkup::inline($quantity) : '';
    }
}
