<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\Order;

final class OrderLines
{
    private const ITEM_META_SEPARATOR = ' · ';

    private const ITEM_META_INDENT = '   ';

    private const MAX_NOTE_LENGTH = 500;

    public static function heading(Order $order): string
    {
        return sprintf(__('Bestelling #%1$s · %2$s', 'minomarkt'), $order->number(), $order->statusLabel());
    }

    public static function slot(Order $order): string
    {
        $start = $order->slotStart();

        return $start !== null ? PlainText::dateTimeRange($start, $order->slotEnd()) : '';
    }

    public static function placedAt(Order $order): string
    {
        $created = $order->wc()->get_date_created();

        return $created instanceof \WC_DateTime
            ? sprintf(__('Besteld op %s', 'minomarkt'), PlainText::dateTime($created))
            : '';
    }

    /** @return list<ScreenLine> */
    public static function timing(Order $order): array
    {
        $slot = self::slot($order);
        $pickup = $slot !== ''
            ? sprintf(__('Afhalen op %s', 'minomarkt'), $slot)
            : __('Geen afhaaltijd bekend', 'minomarkt');
        $lines = [new ScreenLine([TextSpan::bold($pickup)], Icon::Time)];

        $placed = self::placedAt($order);
        if ($placed !== '') {
            $lines[] = ScreenLine::text($placed);
        }

        return $lines;
    }

    public static function total(Order $order): string
    {
        return PlainText::fromHtml($order->formattedTotal());
    }

    public static function listLine(Order $order): ScreenLine
    {
        $start = $order->slotStart();
        $dates = $start !== null
            ? [sprintf(__('Afhalen %s', 'minomarkt'), PlainText::dateTime($start))]
            : [self::placedAt($order), __('Geen afhaaltijd bekend', 'minomarkt')];
        $parts = array_values(array_filter(
            [sprintf('#%s', $order->number()), ...$dates, $order->statusLabel(), self::shortName($order), self::total($order)],
            static fn (string $part): bool => $part !== '',
        ));
        $text = implode(' · ', $parts);

        if ($order->hasCustomerNote() || $order->hasStaffNote()) {
            $text .= ' ' . Icon::Note->glyph();
        }

        return ScreenLine::text($text, Icon::forStatus($order->orderStatus()));
    }

    /** @param list<Order> $orders */
    public static function recentSection(array $orders): ScreenSection
    {
        return new ScreenSection(__('Recente bestellingen', 'minomarkt'), $orders !== []
            ? array_map(self::listLine(...), $orders)
            : [ScreenLine::text(__('Er zijn nog geen bestellingen.', 'minomarkt'), Icon::Empty)]);
    }

    public static function isClosed(Order $order): bool
    {
        return $order->orderStatus()?->isFinal() ?? true;
    }

    public static function showsPersonalData(Order $order): bool
    {
        return !self::isClosed($order);
    }

    public static function customer(Order $order): ?ScreenLine
    {
        if (!self::showsPersonalData($order)) {
            return null;
        }

        $parts = array_values(array_filter(
            [PlainText::fromHtml($order->customerName()), PlainText::fromHtml($order->billingPhone())],
            static fn (string $part): bool => $part !== '',
        ));

        return $parts !== [] ? ScreenLine::text(implode(' · ', $parts)) : null;
    }

    private static function shortName(Order $order): string
    {
        if (!self::showsPersonalData($order)) {
            return '';
        }

        $first = PlainText::fromHtml((string) $order->wc()->get_billing_first_name());
        $last = PlainText::fromHtml((string) $order->wc()->get_billing_last_name());

        return trim($first . ($last !== '' ? ' ' . mb_substr($last, 0, 1, 'UTF-8') . '.' : ''));
    }

    public static function money(Order $order): ScreenLine
    {
        $payment = $order->isPaid()
            ? new TextSpan(sprintf(__('Betaald via %s', 'minomarkt'), PlainText::fromHtml($order->paymentMethodTitle())))
            : TextSpan::bold(__('De klant betaalt bij het afhalen', 'minomarkt'));

        return new ScreenLine([new TextSpan(self::total($order) . ' · '), $payment], Icon::Money);
    }

    public static function note(Order $order): ?ScreenLine
    {
        $note = PlainText::truncate(PlainText::fromHtml($order->customerNote()), self::MAX_NOTE_LENGTH);

        return $note !== '' ? new ScreenLine([TextSpan::bold($note)], Icon::Note) : null;
    }

    /** @return list<ScreenLine> */
    public static function activity(Order $order, int $limit = 3): array
    {
        $lines = [];
        foreach (wc_get_order_notes(['order_id' => $order->id(), 'limit' => $limit, 'orderby' => 'date_created', 'order' => 'DESC']) as $note) {
            $text = PlainText::fromHtml((string) $note->content);
            if ($text === '') {
                continue;
            }
            $time = $note->date_created instanceof \WC_DateTime ? PlainText::dateTime($note->date_created) . ' · ' : '';
            $lines[] = ScreenLine::text($time . PlainText::truncate($text, self::MAX_NOTE_LENGTH));
        }

        return $lines;
    }

    /**
     * @return list<ScreenLine>
     */
    public static function items(Order $order, int $maxItems, bool $withOptions = true): array
    {
        $lines = [];
        $shown = 0;
        $hidden = 0;

        foreach ($order->wc()->get_items() as $item) {
            if (!$item instanceof \WC_Order_Item_Product) {
                continue;
            }

            if ($shown >= $maxItems) {
                $hidden++;
                continue;
            }

            $shown++;
            $lines[] = new ScreenLine([
                TextSpan::bold(sprintf('%d×', (int) $item->get_quantity())),
                new TextSpan(' ' . PlainText::fromHtml((string) $item->get_name())),
            ]);

            $options = $withOptions ? self::itemOptions($item) : '';
            if ($options !== '') {
                $lines[] = new ScreenLine([new TextSpan(self::ITEM_META_INDENT), TextSpan::italic($options)]);
            }
        }

        if ($hidden > 0) {
            $lines[] = new ScreenLine([TextSpan::italic(sprintf(
                _n('Bekijk het overige artikel in wp-admin (%d).', 'Bekijk de overige %d artikelen in wp-admin.', $hidden, 'minomarkt'),
                $hidden,
            ))]);
        }

        return $lines;
    }

    /**
     * @return list<ScreenLine>
     */
    public static function extras(Order $order): array
    {
        $lines = [];

        $collector = self::collector($order);
        if ($collector !== '') {
            $lines[] = ScreenLine::text(sprintf(__('Afhaler: %s', 'minomarkt'), $collector));
        }

        $payment = PlainText::fromHtml($order->paymentMethodTitle());
        if ($payment !== '') {
            $lines[] = ScreenLine::text(sprintf(__('Betaalmethode: %s', 'minomarkt'), $payment));
        }

        $lines[] = ScreenLine::text(sprintf(__('Besteld via %s', 'minomarkt'), $order->origin()->label()));

        return $lines;
    }

    private static function collector(Order $order): string
    {
        if (!self::showsPersonalData($order)) {
            return '';
        }

        $name = PlainText::fromHtml($order->customerName());
        $phone = PlainText::fromHtml($order->billingPhone());
        $parts = [];

        $collectorName = PlainText::fromHtml($order->collectorName());
        if ($collectorName !== '' && mb_strtolower($collectorName, 'UTF-8') !== mb_strtolower($name, 'UTF-8')) {
            $parts[] = $collectorName;
        }

        $collectorPhone = PlainText::fromHtml($order->collectorPhone());
        if ($collectorPhone !== '' && wc_sanitize_phone_number($collectorPhone) !== wc_sanitize_phone_number($phone)) {
            $parts[] = $collectorPhone;
        }

        return implode(' · ', $parts);
    }

    private static function itemOptions(\WC_Order_Item_Product $item): string
    {
        $values = [];
        foreach ($item->get_formatted_meta_data('_', true) as $meta) {
            $value = PlainText::fromHtml((string) ($meta->display_value ?? ''));
            if ($value !== '') {
                $values[] = $value;
            }
        }

        return implode(self::ITEM_META_SEPARATOR, $values);
    }
}
