<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

final class ReceiptContext
{
    /** @return array<string, bool|string|array<string, string>|list<ReceiptField>|list<ReceiptItem>|list<ReceiptFee>> */
    public static function build(ReceiptData $data, ReceiptLayout $layout, string $stylesheetUrl, string $scriptUrl, bool $autoPrint): array
    {
        return [
            'isTest' => $data->isTest,
            'title' => sanitize_file_name($data->documentName . '-' . $layout->filenameSuffix()),
            'brand' => $data->brand,
            'number' => $data->number,
            'createdLabel' => $data->createdLabel,
            'rows' => $data->rows,
            'items' => $data->items,
            'fees' => $data->fees,
            'total' => $data->total,
            'note' => $data->note,
            'i18n' => $data->i18n,
            'stylesheetUrl' => $stylesheetUrl,
            'scriptUrl' => $scriptUrl,
            'layout' => $layout->value,
            'autoPrint' => $autoPrint,
        ];
    }
}
