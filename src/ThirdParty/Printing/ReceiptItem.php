<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

final readonly class ReceiptItem
{
    /** @param list<ReceiptMeta> $meta */
    public function __construct(public int $qty, public string $name, public string $amount, public array $meta)
    {
    }
}
