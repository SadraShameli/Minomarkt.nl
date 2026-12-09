<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

use App\Core\Vite;
use App\Helpers\FeeView;
use App\Helpers\HtmlText;
use App\Helpers\TaxDisplay;
use App\Order\Order;
use Timber\Timber;

final readonly class ReceiptRenderer
{
    public function __construct(private readonly Vite $vite)
    {
    }

    public function render(\WC_Order $order, ReceiptLayout $layout, bool $autoPrint = true): string
    {
        return $this->renderContext($layout, $this->orderData(Order::from($order)), $autoPrint);
    }

    public function renderTest(ReceiptLayout $layout, bool $autoPrint = true): string
    {
        return $this->renderContext($layout, $this->testContext(), $autoPrint);
    }

    public function stylesheetUrl(ReceiptLayout $layout): string
    {
        return $this->vite->asset($layout->stylesheet());
    }

    public function renderContext(ReceiptLayout $layout, ReceiptData $data, bool $autoPrint = true): string
    {
        $context = ReceiptContext::build($data, $layout, $this->stylesheetUrl($layout), $this->vite->asset('assets/admin/receipt.ts'), $autoPrint);

        return (string) Timber::compile($layout->template(), $context);
    }

    public function orderData(Order $order, bool $includePersonalData = true): ReceiptData
    {
        $wc = $order->wc();
        $created = $wc->get_date_created();
        $createdLabel = $created instanceof \WC_DateTime ? (string) wp_date('j F Y · H:i', $created->getTimestamp()) : '';
        $documentDate = $created instanceof \WC_DateTime ? wp_date('Y-m-d', $created->getTimestamp()) . '-' : '';

        return new ReceiptData(
            isTest: false,
            documentName: 'minomarkt-bon-' . $documentDate . 'bestelling-' . $order->number() . ($order->number() !== (string) $order->id() ? '-id-' . $order->id() : ''),
            brand: HtmlText::plain((string) get_bloginfo('name')),
            number: $order->number(),
            createdLabel: $createdLabel,
            rows: $this->detailRows($order, $includePersonalData),
            items: $this->items($wc),
            fees: $this->fees($wc),
            total: HtmlText::plain($order->formattedTotal()),
            note: $includePersonalData ? $order->customerNote() : '',
            i18n: ReceiptLabel::forTemplate(),
        );
    }

    private function testContext(): ReceiptData
    {
        return new ReceiptData(
            isTest: true,
            documentName: 'minomarkt-testbon-' . wp_date('Y-m-d-His'),
            brand: HtmlText::plain((string) get_bloginfo('name')),
            number: '',
            createdLabel: (string) wp_date('j F Y · H:i'),
            rows: [],
            items: [],
            fees: [],
            total: '',
            note: '',
            i18n: ReceiptLabel::forTemplate(),
        );
    }

    /**
     * @return list<ReceiptField>
     */
    private function detailRows(Order $order, bool $includePersonalData): array
    {
        $contact = $includePersonalData ? [
            new ReceiptField(__('Klant', 'minomarkt'), $order->customerName()),
            new ReceiptField(__('Telefoon', 'minomarkt'), $order->effectivePhone()),
        ] : [];
        $candidates = [
            ...$contact,
            new ReceiptField(__('Afhaal', 'minomarkt'), $order->slotLabel()),
            new ReceiptField(__('Betaling', 'minomarkt'), $order->paymentMethodTitle()),
            new ReceiptField(__('Betaalstatus', 'minomarkt'), $order->paymentStatusLabel()),
        ];

        $rows = [];
        foreach ($candidates as $row) {
            $value = HtmlText::plain($row->value);
            if ($value === '') {
                continue;
            }
            $rows[] = new ReceiptField($row->label, $value);
        }

        return $rows;
    }

    /**
     * @return list<ReceiptItem>
     */
    private function items(\WC_Order $order): array
    {
        $items = [];
        foreach ($order->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }

            $meta = [];
            foreach ($item->get_formatted_meta_data('_', true) as $entry) {
                $key = HtmlText::plain((string) ($entry->display_key ?? ''));
                $value = HtmlText::plain((string) ($entry->display_value ?? ''));
                if ($key === '' || $value === '') {
                    continue;
                }
                $meta[] = new ReceiptMeta($key, $value);
            }

            $items[] = new ReceiptItem(
                qty: (int) $item->get_quantity(),
                name: HtmlText::plain((string) $item->get_name()),
                amount: HtmlText::plain((string) wc_price((float) $order->get_line_total($item, TaxDisplay::ordersIncludeTax(), false))),
                meta: $meta,
            );
        }

        return $items;
    }

    /**
     * @return list<ReceiptFee>
     */
    private function fees(\WC_Order $order): array
    {
        return array_map(
            static fn (FeeView $fee): ReceiptFee => new ReceiptFee(HtmlText::plain($fee->label), HtmlText::plain($fee->amountHtml)),
            array_values(FeeView::fromOrder($order)),
        );
    }

}
