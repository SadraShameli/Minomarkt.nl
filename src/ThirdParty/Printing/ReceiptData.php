<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

use App\ThirdParty\Printing\Jobs\PrintStorageUnavailable;

final readonly class ReceiptData
{
    /**
     * @param list<ReceiptField> $rows
     * @param list<ReceiptItem> $items
     * @param list<ReceiptFee> $fees
     * @param array<string, string> $i18n
     */
    public function __construct(
        public bool $isTest,
        public string $documentName,
        public string $brand,
        public string $number,
        public string $createdLabel,
        public array $rows,
        public array $items,
        public array $fees,
        public string $total,
        public string $note,
        public array $i18n,
    ) {
    }

    public function digest(): string
    {
        $json = wp_json_encode([$this->isTest, $this->brand, $this->number, $this->createdLabel, $this->rows, $this->items, $this->fees, $this->total, $this->note, $this->i18n]);

        return is_string($json) ? hash('sha256', $json) : throw new PrintStorageUnavailable();
    }
}
