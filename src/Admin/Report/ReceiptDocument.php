<?php

declare(strict_types=1);

namespace App\Admin\Report;

use App\Helpers\HtmlText;
use App\ThirdParty\Printing\ReceiptData;
use App\ThirdParty\Printing\ReceiptLabel;

final class ReceiptDocument
{
    public static function from(ReceiptData $receipt): ReportDocument
    {
        $lines = [];
        foreach ($receipt->rows as $field) {
            if ($field->value !== '') {
                $lines[] = new DocumentLine(sprintf('%s: %s', $field->label, $field->value));
            }
        }

        if ($receipt->items !== []) {
            $lines[] = new DocumentLine(ReceiptLabel::Item->label(), DocumentLineKind::Columns, ReceiptLabel::Amount->label());
        }
        foreach ($receipt->items as $item) {
            $lines[] = new DocumentLine(sprintf('%d×  %s', $item->qty, $item->name), DocumentLineKind::Item, $item->amount);
            foreach ($item->meta as $option) {
                $lines[] = new DocumentLine(sprintf('%s: %s', $option->key, $option->value), DocumentLineKind::Detail);
            }
        }
        foreach ($receipt->fees as $fee) {
            $lines[] = new DocumentLine($fee->label, amount: $fee->amount);
        }
        $lines[] = new DocumentLine(ReceiptLabel::Total->label(), DocumentLineKind::Total, $receipt->total);

        $note = HtmlText::plain($receipt->note);
        if ($note !== '') {
            $lines[] = new DocumentLine(ReceiptLabel::Note->label(), DocumentLineKind::Heading);
            $lines[] = new DocumentLine($note);
        }

        return new ReportDocument(
            style: DocumentStyle::Receipt,
            brand: $receipt->brand,
            title: sprintf(__('Bon #%s', 'minomarkt'), $receipt->number),
            subtitle: $receipt->createdLabel !== '' ? sprintf(__('Besteld op %s', 'minomarkt'), $receipt->createdLabel) : '',
            stamp: '',
            filenameStem: $receipt->documentName,
            lines: $lines,
        );
    }
}
